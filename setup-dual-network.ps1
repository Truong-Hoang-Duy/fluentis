# Dual-Network Setup Script (Wi-Fi chinh + MongoDB Atlas qua Wi-Fi, Ethernet cho Claude/ChatGPT)
# Yeu cau: Chay PowerShell voi quyen Administrator (Run as Administrator)

param(
    [switch]$UpdateMongoOnly
)

$ErrorActionPreference = "Stop"

# ========== KIEM TRA QUYEN ADMINISTRATOR ==========
$currentIdentity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principalCheck = New-Object Security.Principal.WindowsPrincipal($currentIdentity)
if (-not $principalCheck.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Write-Error "Can chay PowerShell voi quyen Administrator (chuot phai PowerShell -> Run as Administrator)."
    exit 1
}

# ========== CAU HINH ==========
$WIFI_METRIC = 10
$ETHERNET_METRIC = 25
$CLAUDE_ROUTE_METRIC = 5
$MONGO_ROUTE_METRIC = 5
$ANTHROPIC_CIDR = "160.79.104.0/21"
$PUBLIC_DNS = "8.8.8.8"

# Co the dien them cac host MongoDB Atlas khac neu can; mac dinh script tu doc them tu file .env
$EXTRA_MONGO_HOSTS = @(
    "fluentis.nmsc0uo.mongodb.net"
)

# ========== HAM HO TRO ==========
function Get-MongoHostsFromEnv {
    param([string]$EnvPath)
    $hosts = New-Object System.Collections.Generic.List[string]
    if (-not (Test-Path $EnvPath)) {
        return $hosts
    }
    $lines = Get-Content -Path $EnvPath -ErrorAction SilentlyContinue
    foreach ($line in $lines) {
        $trimmed = $line.Trim()
        if ($trimmed -match "^MONGODB_URI\s*=\s*(.+)$") {
            $uri = $Matches[1].Trim().Trim('"').Trim("'")
            if ($uri -match "^mongodb\+srv://(?:[^@/]+@)?([^/?,]+)") {
                $h = $Matches[1].Trim()
                if ($h -and -not $hosts.Contains($h)) {
                    $hosts.Add($h)
                }
            } elseif ($uri -match "^mongodb://(?:[^@/]+@)?([^/?]+)") {
                foreach ($part in $Matches[1].Split(",")) {
                    $h = ($part -replace ":\d+$", "").Trim()
                    if ($h -and $h -ne "127.0.0.1" -and $h -ne "localhost" -and -not $hosts.Contains($h)) {
                        $hosts.Add($h)
                    }
                }
            }
        }
    }
    return $hosts
}

function Resolve-MongoAtlasIps {
    param([string[]]$SrvHosts)
    $shardHosts = New-Object System.Collections.Generic.HashSet[string]
    $ipv4Set = New-Object System.Collections.Generic.HashSet[string]

    foreach ($srvHost in $SrvHosts) {
        if (-not $srvHost) { continue }

        # 1) Thu tra ban ghi SRV (_mongodb._tcp.<host>) - thu DNS mac dinh truoc, loi thi dung 8.8.8.8
        $srvRecords = $null
        try {
            $srvRecords = Resolve-DnsName -Name "_mongodb._tcp.$srvHost" -Type SRV -ErrorAction Stop |
                Where-Object { $_.Type -eq "SRV" -and $_.NameTarget }
        } catch {
            try {
                $srvRecords = Resolve-DnsName -Name "_mongodb._tcp.$srvHost" -Type SRV -Server $PUBLIC_DNS -ErrorAction Stop |
                    Where-Object { $_.Type -eq "SRV" -and $_.NameTarget }
            } catch {
                $srvRecords = $null
            }
        }

        if ($srvRecords) {
            foreach ($rec in $srvRecords) {
                [void]$shardHosts.Add($rec.NameTarget.TrimEnd("."))
            }
        } else {
            # Truong hop la hostname truc tiep (khong phai SRV)
            [void]$shardHosts.Add($srvHost)
        }
    }

    foreach ($sh in $shardHosts) {
        $aRecords = $null
        try {
            $aRecords = Resolve-DnsName -Name $sh -Type A -ErrorAction Stop |
                Where-Object { $_.Type -eq "A" -and $_.IPAddress }
        } catch {
            try {
                $aRecords = Resolve-DnsName -Name $sh -Type A -Server $PUBLIC_DNS -ErrorAction Stop |
                    Where-Object { $_.Type -eq "A" -and $_.IPAddress }
            } catch {
                $aRecords = $null
            }
        }

        if ($aRecords) {
            foreach ($a in $aRecords) {
                [void]$ipv4Set.Add($a.IPAddress)
            }
        }
    }

    return @{
        ShardHosts = @($shardHosts)
        IPs        = @($ipv4Set)
    }
}

function Apply-MongoWifiRoutes {
    param(
        [string]$WifiAlias,
        [string]$WifiGateway,
        [int]$RouteMetric
    )

    # Gom host tu .env + danh sach bo sung
    $envPath = Join-Path $PSScriptRoot ".env"
    $allHosts = New-Object System.Collections.Generic.HashSet[string]
    foreach ($h in (Get-MongoHostsFromEnv -EnvPath $envPath)) { [void]$allHosts.Add($h) }
    foreach ($h in $EXTRA_MONGO_HOSTS) { [void]$allHosts.Add($h) }

    if ($allHosts.Count -eq 0) {
        Write-Warning "Khong tim thay host MongoDB Atlas nao trong .env hoac danh sach cau hinh."
        return @{ ShardHosts = @(); IPs = @() }
    }

    # Dam bao DNS 8.8.8.8 cung di qua Wi-Fi de tra SRV khong bi DNS cong ty chan
    Remove-NetRoute -DestinationPrefix "$PUBLIC_DNS/32" -Confirm:$false -ErrorAction SilentlyContinue
    New-NetRoute -DestinationPrefix "$PUBLIC_DNS/32" `
        -InterfaceAlias $WifiAlias `
        -NextHop $WifiGateway `
        -RouteMetric $RouteMetric -ErrorAction SilentlyContinue | Out-Null

    $resolved = Resolve-MongoAtlasIps -SrvHosts @($allHosts)
    foreach ($ip in $resolved.IPs) {
        $prefix = "$ip/32"
        Remove-NetRoute -DestinationPrefix $prefix -Confirm:$false -ErrorAction SilentlyContinue
        New-NetRoute -DestinationPrefix $prefix `
            -InterfaceAlias $WifiAlias `
            -NextHop $WifiGateway `
            -RouteMetric $RouteMetric | Out-Null
        Write-Host "  MongoDB $prefix -> $WifiGateway (qua $WifiAlias, metric $RouteMetric)" -ForegroundColor Green
    }

    return $resolved
}

# ========== 1. TU DONG PHAT HIEN INTERFACE ==========
Write-Host "[1] Dang phat hien interface mang..." -ForegroundColor Cyan

$eth = Get-NetAdapter -Physical |
    Where-Object { ($_.MediaType -like "*802.3*" -or $_.Name -match "Ethernet") -and $_.Status -eq "Up" } |
    Select-Object -First 1
if (-not $eth) {
    $eth = Get-NetAdapter -Physical |
        Where-Object { $_.MediaType -like "*802.3*" -or $_.Name -match "Ethernet" } |
        Select-Object -First 1
}

$wifi = Get-NetAdapter -Physical |
    Where-Object { ($_.MediaType -like "*Native 802.11*" -or $_.Name -match "Wi-Fi") -and $_.Status -eq "Up" } |
    Select-Object -First 1
if (-not $wifi) {
    $wifi = Get-NetAdapter -Physical |
        Where-Object { $_.MediaType -like "*Native 802.11*" -or $_.Name -match "Wi-Fi" } |
        Select-Object -First 1
}

if (-not $wifi) {
    Write-Error "KHONG tim thay card mang Wi-Fi."
    exit 1
}
if (-not $UpdateMongoOnly -and -not $eth) {
    Write-Error "KHONG tim thay card mang Ethernet. Vui long cam cap mang."
    exit 1
}

Write-Host "  Wi-Fi    : $($wifi.Name) (Status: $($wifi.Status))" -ForegroundColor Green
if ($eth) {
    Write-Host "  Ethernet : $($eth.Name) (Status: $($eth.Status))" -ForegroundColor Green
}

# ========== 2. LAY GATEWAY ==========
Write-Host "`n[2] Dang lay thong tin Gateway..." -ForegroundColor Cyan

$wifiRoute = Get-NetRoute -InterfaceAlias $wifi.Name -AddressFamily IPv4 |
    Where-Object { $_.DestinationPrefix -eq "0.0.0.0/0" } | Select-Object -First 1

if (-not $wifiRoute) {
    Write-Error "Wi-Fi '$($wifi.Name)' khong co Default Gateway. Hay bat va ket noi Wi-Fi truoc."
    exit 1
}
$wifiGw = $wifiRoute.NextHop
Write-Host "  Wi-Fi Gateway    : $wifiGw" -ForegroundColor Green

if ($UpdateMongoOnly) {
    Write-Host "`n[MongoOnly] Dang cap nhat static route MongoDB Atlas qua Wi-Fi..." -ForegroundColor Cyan
    [void](Apply-MongoWifiRoutes -WifiAlias $wifi.Name -WifiGateway $wifiGw -RouteMetric $MONGO_ROUTE_METRIC)
    exit 0
}

$ethRoute = Get-NetRoute -InterfaceAlias $eth.Name -AddressFamily IPv4 |
    Where-Object { $_.DestinationPrefix -eq "0.0.0.0/0" } | Select-Object -First 1

if (-not $ethRoute) {
    Write-Error "Ethernet '$($eth.Name)' khong co Default Gateway. Kiem tra cau hinh IP."
    exit 1
}
$ethGw = $ethRoute.NextHop
Write-Host "  Ethernet Gateway : $ethGw" -ForegroundColor Green

# ========== 3. SET METRIC (INTERFACE + DEFAULT ROUTE) ==========
Write-Host "`n[3] Dang set metric uu tien Wi-Fi lam duong chinh..." -ForegroundColor Cyan

Set-NetIPInterface -InterfaceAlias $wifi.Name -AddressFamily IPv4 -AutomaticMetric Disabled -InterfaceMetric $WIFI_METRIC
Set-NetRoute -InterfaceAlias $wifi.Name -DestinationPrefix "0.0.0.0/0" -NextHop $wifiGw -RouteMetric $WIFI_METRIC -ErrorAction SilentlyContinue
Write-Host "  Wi-Fi metric     -> $WIFI_METRIC (duong chinh)" -ForegroundColor Green

Set-NetIPInterface -InterfaceAlias $eth.Name -AddressFamily IPv4 -AutomaticMetric Disabled -InterfaceMetric $ETHERNET_METRIC
Set-NetRoute -InterfaceAlias $eth.Name -DestinationPrefix "0.0.0.0/0" -NextHop $ethGw -RouteMetric $ETHERNET_METRIC -ErrorAction SilentlyContinue
Write-Host "  Ethernet metric  -> $ETHERNET_METRIC (du phong)" -ForegroundColor Green

# ========== 4. STATIC ROUTE CHO CLAUDE QUA ETHERNET ==========
Write-Host "`n[4] Dang them static route cho Anthropic/Claude qua Ethernet..." -ForegroundColor Cyan

Remove-NetRoute -DestinationPrefix $ANTHROPIC_CIDR -Confirm:$false -ErrorAction SilentlyContinue
New-NetRoute -DestinationPrefix $ANTHROPIC_CIDR `
    -InterfaceAlias $eth.Name `
    -NextHop $ethGw `
    -RouteMetric $CLAUDE_ROUTE_METRIC | Out-Null

Write-Host "  $ANTHROPIC_CIDR -> $ethGw (qua $($eth.Name), metric $CLAUDE_ROUTE_METRIC)" -ForegroundColor Green

# ========== 5. STATIC ROUTE CHO MONGODB ATLAS QUA WI-FI ==========
Write-Host "`n[5] Dang them static route cho MongoDB Atlas qua Wi-Fi..." -ForegroundColor Cyan

$mongoResult = Apply-MongoWifiRoutes -WifiAlias $wifi.Name -WifiGateway $wifiGw -RouteMetric $MONGO_ROUTE_METRIC
if ($mongoResult.IPs.Count -eq 0) {
    Write-Warning "Chua phan giai duoc IP MongoDB Atlas nao. Hay kiem tra ket noi Wi-Fi va file .env."
}

# Tao Scheduled Task cap nhat IP MongoDB Atlas moi 1 gio (phong truong hop Atlas doi IP shard)
$mongoTaskName = "UpdateMongoDBWifiRoutes"
$existingMongoTask = Get-ScheduledTask -TaskName $mongoTaskName -ErrorAction SilentlyContinue
if ($existingMongoTask) {
    Unregister-ScheduledTask -TaskName $mongoTaskName -Confirm:$false
}

$thisScript = Join-Path $PSScriptRoot "setup-dual-network.ps1"
$mongoAction = New-ScheduledTaskAction -Execute "powershell.exe" `
    -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$thisScript`" -UpdateMongoOnly"
$mongoTrigger = New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Hours 1)
$mongoPrincipal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest

Register-ScheduledTask -TaskName $mongoTaskName `
    -Action $mongoAction `
    -Trigger $mongoTrigger `
    -Principal $mongoPrincipal `
    -Description "Tu dong cap nhat route MongoDB Atlas qua Wi-Fi moi gio" | Out-Null
Write-Host "  Scheduled Task '$mongoTaskName' da duoc tao (cap nhat IP MongoDB moi 1 gio)" -ForegroundColor Green

# ========== 6. ROUTE CHO CHATGPT (NEU CO SCRIPT DI KEM) ==========
$chatgptScript = Join-Path $PSScriptRoot "update-chatgpt-route.ps1"
if (Test-Path $chatgptScript) {
    Write-Host "`n[6] Dang them route cho ChatGPT/OpenAI..." -ForegroundColor Cyan
    & $chatgptScript

    $taskName = "UpdateChatGPTRoutes"
    $existingTask = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
    if ($existingTask) {
        Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
    }

    $action = New-ScheduledTaskAction -Execute "powershell.exe" `
        -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$chatgptScript`""
    $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Hours 1)
    $principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest

    Register-ScheduledTask -TaskName $taskName `
        -Action $action `
        -Trigger $trigger `
        -Principal $principal `
        -Description "Tu dong cap nhat route ChatGPT/OpenAI qua Ethernet moi gio" | Out-Null
    Write-Host "  Scheduled Task '$taskName' da duoc tao" -ForegroundColor Green
}

# ========== 7. KIEM TRA KET QUA & TEST CONG 27017 ==========
Write-Host "`n========== KET QUA ==========" -ForegroundColor Yellow

Write-Host "`nDefault Routes:" -ForegroundColor White
Get-NetRoute -AddressFamily IPv4 |
    Where-Object { $_.DestinationPrefix -eq "0.0.0.0/0" } |
    Format-Table InterfaceAlias, NextHop, RouteMetric, InterfaceMetric -AutoSize

Write-Host "Static Route (Claude -> Ethernet):" -ForegroundColor White
Get-NetRoute -DestinationPrefix $ANTHROPIC_CIDR -ErrorAction SilentlyContinue |
    Format-Table InterfaceAlias, NextHop, RouteMetric -AutoSize

Write-Host "Static Routes (MongoDB Atlas -> Wi-Fi): $($mongoResult.IPs.Count) IPs" -ForegroundColor White
if ($mongoResult.ShardHosts.Count -gt 0) {
    $firstShard = $mongoResult.ShardHosts[0]
    Write-Host "`nDang kiem tra nhanh cong 27017 toi $firstShard ..." -ForegroundColor Cyan
    $tcp = Test-NetConnection -ComputerName $firstShard -Port 27017 -WarningAction SilentlyContinue
    if ($tcp.TcpTestSucceeded) {
        Write-Host "  [OK] Ket noi MongoDB Atlas cong 27017 qua Wi-Fi THANH CONG!" -ForegroundColor Green
    } else {
        Write-Host "  [LOI] Chua ket noi duoc cong 27017 toi $firstShard (kiem tra lai Wi-Fi)." -ForegroundColor Red
    }
}

Write-Host "`nHoan tat!" -ForegroundColor Green
Write-Host "  - Wi-Fi    : Internet chinh + MongoDB Atlas (tu dong cap nhat IP moi gio)" -ForegroundColor White
Write-Host "  - Ethernet : Du phong + Claude/Anthropic" -ForegroundColor White
