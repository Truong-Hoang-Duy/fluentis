/**
 * Từ điển Anh–Việt offline cho các từ thông dụng hay xuất hiện trong câu ví dụ,
 * đề Đọc/Nghe và bài nối từ Aptis (dự phòng tức thì khi mạng chậm hoặc chặn API dịch).
 */
export interface CommonDictEntry {
  posVi: string;
  meaningVi: string;
  ipa?: string;
}

export const COMMON_EN_VI: Record<string, CommonDictEntry> = {
  // Động từ phổ biến
  meet: { posVi: "động từ", meaningVi: "gặp gỡ; đáp ứng (hạn chót, yêu cầu)", ipa: "/miːt/" },
  reach: { posVi: "động từ", meaningVi: "đạt được, đi đến; vươn tới", ipa: "/riːtʃ/" },
  book: { posVi: "động từ / danh từ", meaningVi: "đặt trước (vé, phòng, địa điểm); quyển sách", ipa: "/bʊk/" },
  face: { posVi: "động từ / danh từ", meaningVi: "đối mặt với; khuôn mặt", ipa: "/feɪs/" },
  attend: { posVi: "động từ", meaningVi: "tham dự, có mặt tại", ipa: "/əˈtend/" },
  buy: { posVi: "động từ", meaningVi: "mua", ipa: "/baɪ/" },
  check: { posVi: "động từ", meaningVi: "kiểm tra, đối chiếu", ipa: "/tʃek/" },
  inform: { posVi: "động từ", meaningVi: "thông báo, báo cho biết", ipa: "/ɪnˈfɔːm/" },
  pause: { posVi: "động từ / danh từ", meaningVi: "tạm dừng, ngừng lại", ipa: "/pɔːz/" },
  act: { posVi: "động từ", meaningVi: "hành động; diễn xuất", ipa: "/ækt/" },
  acting: { posVi: "động từ / danh từ", meaningVi: "hành động; diễn xuất", ipa: "/ˈæk.tɪŋ/" },
  feel: { posVi: "động từ", meaningVi: "cảm thấy", ipa: "/fiːl/" },
  remove: { posVi: "động từ", meaningVi: "loại bỏ, gỡ bỏ, dời đi", ipa: "/rɪˈmuːv/" },
  get: { posVi: "động từ", meaningVi: "nhận được, có được, trở nên", ipa: "/ɡet/" },
  rid: { posVi: "động từ", meaningVi: "loại bỏ, thoát khỏi (get rid of)", ipa: "/rɪd/" },
  delay: { posVi: "động từ / danh từ", meaningVi: "trì hoãn; sự chậm trễ", ipa: "/dɪˈleɪ/" },
  help: { posVi: "động từ / danh từ", meaningVi: "giúp đỡ; sự trợ giúp", ipa: "/help/" },
  pay: { posVi: "động từ", meaningVi: "trả tiền, thanh toán; dành (sự chú ý)", ipa: "/peɪ/" },
  make: { posVi: "động từ", meaningVi: "tạo ra, làm, thực hiện", ipa: "/meɪk/" },
  file: { posVi: "động từ / danh từ", meaningVi: "nộp, gửi (đơn khiếu nại); hồ sơ", ipa: "/faɪl/" },
  offer: { posVi: "động từ / danh từ", meaningVi: "đề nghị, đưa ra; lời đề nghị", ipa: "/ˈɒf.ər/" },
  borrow: { posVi: "động từ", meaningVi: "mượn", ipa: "/ˈbɒr.əʊ/" },
  submit: { posVi: "động từ", meaningVi: "nộp, gửi đi (bài, biểu mẫu)", ipa: "/səbˈmɪt/" },
  submitted: { posVi: "động từ", meaningVi: "đã nộp, đã gửi đi", ipa: "/səbˈmɪt.ɪd/" },
  send: { posVi: "động từ", meaningVi: "gửi đi", ipa: "/send/" },
  log: { posVi: "động từ", meaningVi: "đăng nhập (log in/into); ghi chép", ipa: "/lɒɡ/" },
  fill: { posVi: "động từ", meaningVi: "điền vào (fill out/in); làm đầy", ipa: "/fɪl/" },
  return: { posVi: "động từ / danh từ", meaningVi: "trả lại, quay lại; sự trở về", ipa: "/rɪˈtɜːn/" },
  specify: { posVi: "động từ", meaningVi: "ghi rõ, chỉ rõ, nêu cụ thể", ipa: "/ˈspes.ɪ.faɪ/" },
  need: { posVi: "động từ / danh từ", meaningVi: "cần; nhu cầu", ipa: "/niːd/" },
  use: { posVi: "động từ / danh từ", meaningVi: "sử dụng, dùng; công dụng", ipa: "/juːz/" },
  wear: { posVi: "động từ", meaningVi: "đội, mặc, đeo", ipa: "/weər/" },
  wearing: { posVi: "động từ", meaningVi: "đang đội, đang mặc", ipa: "/ˈweə.rɪŋ/" },
  enter: { posVi: "động từ", meaningVi: "bước vào, đi vào; tham gia", ipa: "/ˈen.tər/" },
  entering: { posVi: "động từ", meaningVi: "bước vào, đi vào", ipa: "/ˈen.tər.ɪŋ/" },
  discuss: { posVi: "động từ", meaningVi: "thảo luận, bàn bạc", ipa: "/dɪˈskʌs/" },
  charge: { posVi: "động từ / danh từ", meaningVi: "tính phí; sạc pin; khoản phí", ipa: "/tʃɑːdʒ/" },
  charged: { posVi: "động từ", meaningVi: "bị tính phí, thu thêm phí", ipa: "/tʃɑːdʒd/" },
  charging: { posVi: "động từ", meaningVi: "sạc pin; tính phí", ipa: "/ˈtʃɑː.dʒɪŋ/" },
  provide: { posVi: "động từ", meaningVi: "cung cấp", ipa: "/prəˈvaɪd/" },
  provided: { posVi: "động từ", meaningVi: "được cung cấp", ipa: "/prəˈvaɪ.dɪd/" },
  show: { posVi: "động từ", meaningVi: "cho thấy, hiển thị, chỉ ra", ipa: "/ʃəʊ/" },
  showing: { posVi: "động từ", meaningVi: "cho thấy, thể hiện", ipa: "/ˈʃəʊ.ɪŋ/" },
  lead: { posVi: "động từ", meaningVi: "dẫn tới, dẫn dắt", ipa: "/liːd/" },
  leading: { posVi: "động từ / tính từ", meaningVi: "dẫn tới; hàng đầu", ipa: "/ˈliː.dɪŋ/" },
  prove: { posVi: "động từ", meaningVi: "chứng minh", ipa: "/pruːv/" },
  proving: { posVi: "động từ", meaningVi: "chứng minh", ipa: "/ˈpruː.vɪŋ/" },
  happen: { posVi: "động từ", meaningVi: "xảy ra, diễn ra", ipa: "/ˈhæp.ən/" },
  happens: { posVi: "động từ", meaningVi: "xảy ra, diễn ra", ipa: "/ˈhæp.ənz/" },
  complete: { posVi: "động từ / tính từ", meaningVi: "hoàn thành; hoàn chỉnh", ipa: "/kəmˈpliːt/" },
  completed: { posVi: "động từ / tính từ", meaningVi: "được hoàn thành", ipa: "/kəmˈpliː.tɪd/" },
  memorise: { posVi: "động từ", meaningVi: "học thuộc lòng, ghi nhớ", ipa: "/ˈmem.ə.raɪz/" },
  memorised: { posVi: "tính từ / động từ", meaningVi: "đã học thuộc lòng", ipa: "/ˈmem.ə.raɪzd/" },
  avoid: { posVi: "động từ", meaningVi: "tránh, né tránh", ipa: "/əˈvɔɪd/" },
  allow: { posVi: "động từ", meaningVi: "cho phép", ipa: "/əˈlaʊ/" },
  choose: { posVi: "động từ", meaningVi: "lựa chọn", ipa: "/tʃuːz/" },
  decide: { posVi: "động từ", meaningVi: "quyết định", ipa: "/dɪˈsaɪd/" },
  expect: { posVi: "động từ", meaningVi: "mong đợi, dự kiến", ipa: "/ɪkˈspekt/" },
  explain: { posVi: "động từ", meaningVi: "giải thích", ipa: "/ɪkˈspleɪn/" },
  include: { posVi: "động từ", meaningVi: "bao gồm", ipa: "/ɪnˈkluːd/" },
  increase: { posVi: "động từ / danh từ", meaningVi: "tăng lên; sự gia tăng", ipa: "/ɪnˈkriːs/" },
  manage: { posVi: "động từ", meaningVi: "quản lý; xoay xở được", ipa: "/ˈmæn.ɪdʒ/" },
  prefer: { posVi: "động từ", meaningVi: "thích hơn", ipa: "/prɪˈfɜːr/" },
  prevent: { posVi: "động từ", meaningVi: "ngăn chặn, phòng ngừa", ipa: "/prɪˈvent/" },
  promise: { posVi: "động từ / danh từ", meaningVi: "hứa; lời hứa", ipa: "/ˈprɒm.ɪs/" },
  receive: { posVi: "động từ", meaningVi: "nhận được", ipa: "/rɪˈsiːv/" },
  recommend: { posVi: "động từ", meaningVi: "gợi ý, đề xuất, khuyên dùng", ipa: "/ˌrek.əˈmend/" },
  remind: { posVi: "động từ", meaningVi: "nhắc nhở", ipa: "/rɪˈmaɪnd/" },
  reserve: { posVi: "động từ", meaningVi: "đặt chỗ trước, giữ chỗ", ipa: "/rɪˈzɜːv/" },
  save: { posVi: "động từ", meaningVi: "tiết kiệm; lưu lại; cứu", ipa: "/seɪv/" },
  share: { posVi: "động từ / danh từ", meaningVi: "chia sẻ; phần", ipa: "/ʃeər/" },
  spend: { posVi: "động từ", meaningVi: "dành (thời gian); tiêu (tiền)", ipa: "/spend/" },
  suggest: { posVi: "động từ", meaningVi: "đề xuất, gợi ý", ipa: "/səˈdʒest/" },
  support: { posVi: "động từ / danh từ", meaningVi: "hỗ trợ, ủng hộ; sự hỗ trợ", ipa: "/səˈpɔːt/" },

  // Tính từ & Trạng từ phổ biến
  tight: { posVi: "tính từ", meaningVi: "gấp gáp, eo hẹp (thời gian, ngân sách); chặt, khít", ipa: "/taɪt/" },
  fair: { posVi: "tính từ / danh từ", meaningVi: "công bằng, hợp lý; hội chợ", ipa: "/feər/" },
  severe: { posVi: "tính từ", meaningVi: "nghiêm trọng, khắc nghiệt, dữ dội", ipa: "/sɪˈvɪər/" },
  final: { posVi: "tính từ", meaningVi: "cuối cùng, chung kết", ipa: "/ˈfaɪ.nəl/" },
  true: { posVi: "tính từ", meaningVi: "đúng, chính xác, thật", ipa: "/truː/" },
  accurate: { posVi: "tính từ", meaningVi: "chính xác, đúng đắn", ipa: "/ˈæk.jə.rət/" },
  officially: { posVi: "trạng từ", meaningVi: "một cách chính thức", ipa: "/əˈfɪʃ.əl.i/" },
  official: { posVi: "tính từ", meaningVi: "chính thức", ipa: "/əˈfɪʃ.əl/" },
  uncertain: { posVi: "tính từ", meaningVi: "chưa chắc chắn, không rõ ràng", ipa: "/ʌnˈsɜː.tən/" },
  completely: { posVi: "trạng từ", meaningVi: "hoàn toàn, triệt để", ipa: "/kəmˈpliːt.li/" },
  heavy: { posVi: "tính từ", meaningVi: "nặng; dày đặc, đông đúc (giao thông, mưa)", ipa: "/ˈhev.i/" },
  close: { posVi: "tính từ / động từ", meaningVi: "kỹ lưỡng, sát sao, gần gũi; đóng lại", ipa: "/kləʊs/" },
  steady: { posVi: "tính từ", meaningVi: "đều đặn, ổn định, vững chắc", ipa: "/ˈsted.i/" },
  formal: { posVi: "tính từ", meaningVi: "trang trọng, chính thức", ipa: "/ˈfɔː.məl/" },
  informal: { posVi: "tính từ", meaningVi: "thân mật, không trang trọng", ipa: "/ɪnˈfɔː.məl/" },
  generous: { posVi: "tính từ", meaningVi: "hào phóng, rộng rãi", ipa: "/ˈdʒen.ər.əs/" },
  yearly: { posVi: "tính từ / trạng từ", meaningVi: "hằng năm, mỗi năm một lần", ipa: "/ˈjɪə.li/" },
  required: { posVi: "tính từ", meaningVi: "bắt buộc, được yêu cầu", ipa: "/rɪˈkwaɪəd/" },
  additional: { posVi: "tính từ", meaningVi: "thêm, bổ sung", ipa: "/əˈdɪʃ.ən.əl/" },
  usual: { posVi: "tính từ", meaningVi: "thông thường, thường lệ", ipa: "/ˈjuː.ʒu.əl/" },
  free: { posVi: "tính từ", meaningVi: "miễn phí; rảnh rỗi; tự do", ipa: "/friː/" },
  narrow: { posVi: "tính từ", meaningVi: "hẹp, chật hẹp", ipa: "/ˈnær.əʊ/" },
  long: { posVi: "tính từ", meaningVi: "dài, lâu", ipa: "/lɒŋ/" },
  printed: { posVi: "tính từ", meaningVi: "bản in, được in ra", ipa: "/ˈprɪn.tɪd/" },
  digital: { posVi: "tính từ", meaningVi: "kỹ thuật số, điện tử", ipa: "/ˈdɪdʒ.ɪ.təl/" },
  public: { posVi: "tính từ", meaningVi: "công cộng, công khai", ipa: "/ˈpʌb.lɪk/" },
  latest: { posVi: "tính từ", meaningVi: "muộn nhất; mới nhất", ipa: "/ˈleɪ.tɪst/" },
  exact: { posVi: "tính từ", meaningVi: "chính xác, đúng", ipa: "/ɪɡˈzækt/" },
  professional: { posVi: "tính từ", meaningVi: "chuyên nghiệp", ipa: "/prəˈfeʃ.ən.əl/" },
  online: { posVi: "tính từ / trạng từ", meaningVi: "trực tuyến, trên mạng", ipa: "/ˌɒnˈlaɪn/" },
  full: { posVi: "tính từ", meaningVi: "đầy đủ, trọn vẹn", ipa: "/fʊl/" },
  older: { posVi: "tính từ", meaningVi: "lớn tuổi hơn, cũ hơn", ipa: "/ˈəʊl.dər/" },
  real: { posVi: "tính từ", meaningVi: "thật, thực tế", ipa: "/rɪəl/" },
  different: { posVi: "tính từ", meaningVi: "khác nhau", ipa: "/ˈdɪf.ər.ənt/" },
  finally: { posVi: "trạng từ", meaningVi: "cuối cùng thì", ipa: "/ˈfaɪ.nəl.i/" },
  once: { posVi: "liên từ / trạng từ", meaningVi: "một khi, ngay khi; một lần", ipa: "/wʌns/" },
  within: { posVi: "giới từ", meaningVi: "trong vòng (thời gian, phạm vi)", ipa: "/wɪˈðɪn/" },
  outside: { posVi: "giới từ / trạng từ", meaningVi: "bên ngoài", ipa: "/ˌaʊtˈsaɪd/" },
  inside: { posVi: "giới từ / trạng từ", meaningVi: "bên trong", ipa: "/ɪnˈsaɪd/" },
  instead: { posVi: "trạng từ", meaningVi: "thay vào đó", ipa: "/ɪnˈsted/" },
  rather: { posVi: "trạng từ", meaningVi: "hơn là (rather than); khá là", ipa: "/ˈrɑː.ðər/" },
  strict: { posVi: "tính từ", meaningVi: "nghiêm ngặt, chặt chẽ", ipa: "/strɪkt/" },
  gentle: { posVi: "tính từ", meaningVi: "nhẹ nhàng, dịu dàng", ipa: "/ˈdʒen.təl/" },
  practical: { posVi: "tính từ", meaningVi: "thực tế, thiết thực", ipa: "/ˈpræk.tɪ.kəl/" },
  suitable: { posVi: "tính từ", meaningVi: "phù hợp, thích hợp", ipa: "/ˈsuː.tə.bəl/" },
  necessary: { posVi: "tính từ", meaningVi: "cần thiết", ipa: "/ˈnes.ə.sər.i/" },
  popular: { posVi: "tính từ", meaningVi: "phổ biến, được ưa chuộng", ipa: "/ˈpɒp.jə.lər/" },
  regular: { posVi: "tính từ", meaningVi: "thường xuyên, đều đặn", ipa: "/ˈreɡ.jə.lər/" },

  // Danh từ phổ biến
  staff: { posVi: "danh từ", meaningVi: "nhân viên, đội ngũ nhân sự", ipa: "/stɑːf/" },
  dress: { posVi: "danh từ / động từ", meaningVi: "trang phục (dress rehearsal = tổng duyệt); váy đầm", ipa: "/dres/" },
  information: { posVi: "danh từ", meaningVi: "thông tin", ipa: "/ˌɪn.fəˈmeɪ.ʃən/" },
  something: { posVi: "đại từ", meaningVi: "một thứ gì đó, điều gì đó", ipa: "/ˈsʌm.θɪŋ/" },
  someone: { posVi: "đại từ", meaningVi: "ai đó, một người nào đó", ipa: "/ˈsʌm.wʌn/" },
  everyone: { posVi: "đại từ", meaningVi: "mọi người", ipa: "/ˈev.ri.wʌn/" },
  member: { posVi: "danh từ", meaningVi: "thành viên, hội viên", ipa: "/ˈmem.bər/" },
  members: { posVi: "danh từ", meaningVi: "các thành viên, hội viên", ipa: "/ˈmem.bəz/" },
  equipment: { posVi: "danh từ", meaningVi: "thiết bị, trang thiết bị", ipa: "/ɪˈkwɪp.mənt/" },
  coordinator: { posVi: "danh từ", meaningVi: "người điều phối, điều phối viên", ipa: "/kəʊˈɔː.dɪ.neɪ.tər/" },
  confirmation: { posVi: "danh từ", meaningVi: "sự xác nhận, thư xác nhận", ipa: "/ˌkɒn.fəˈmeɪ.ʃən/" },
  account: { posVi: "danh từ", meaningVi: "tài khoản", ipa: "/əˈkaʊnt/" },
  form: { posVi: "danh từ", meaningVi: "biểu mẫu, mẫu đơn", ipa: "/fɔːm/" },
  model: { posVi: "danh từ", meaningVi: "mẫu mã, đời máy; mô hình", ipa: "/ˈmɒd.əl/" },
  trip: { posVi: "danh từ", meaningVi: "chuyến đi", ipa: "/trɪp/" },
  trips: { posVi: "danh từ", meaningVi: "các chuyến đi", ipa: "/trɪps/" },
  weekend: { posVi: "danh từ", meaningVi: "cuối tuần", ipa: "/ˌwiːkˈend/" },
  noon: { posVi: "danh từ", meaningVi: "buổi trưa (12 giờ trưa)", ipa: "/nuːn/" },
  safety: { posVi: "danh từ", meaningVi: "sự an toàn", ipa: "/ˈseɪf.ti/" },
  helmet: { posVi: "danh từ", meaningVi: "mũ bảo hộ, mũ bảo hiểm", ipa: "/ˈhel.mət/" },
  construction: { posVi: "danh từ", meaningVi: "xây dựng, công trình", ipa: "/kənˈstrʌk.ʃən/" },
  site: { posVi: "danh từ", meaningVi: "công trường, địa điểm; trang web", ipa: "/saɪt/" },
  client: { posVi: "danh từ", meaningVi: "khách hàng", ipa: "/ˈklaɪ.ənt/" },
  tax: { posVi: "danh từ", meaningVi: "thuế", ipa: "/tæks/" },
  record: { posVi: "danh từ / động từ", meaningVi: "hồ sơ, bản ghi; ghi âm", ipa: "/ˈrek.ɔːd/" },
  records: { posVi: "danh từ", meaningVi: "hồ sơ, sổ sách, dữ liệu lưu trữ", ipa: "/ˈrek.ɔːdz/" },
  price: { posVi: "danh từ", meaningVi: "giá cả, mức giá", ipa: "/praɪs/" },
  courtesy: { posVi: "danh từ", meaningVi: "sự lịch sự, phép lịch sự, nhã ý", ipa: "/ˈkɜː.tə.si/" },
  airline: { posVi: "danh từ", meaningVi: "hãng hàng không", ipa: "/ˈeə.laɪn/" },
  duty: { posVi: "danh từ", meaningVi: "ca trực, nhiệm vụ (on duty = đang trực)", ipa: "/ˈdjuː.ti/" },
  passage: { posVi: "danh từ", meaningVi: "lối đi, hành lang; đoạn văn", ipa: "/ˈpæs.ɪdʒ/" },
  building: { posVi: "danh từ", meaningVi: "tòa nhà", ipa: "/ˈbɪl.dɪŋ/" },
  proof: { posVi: "danh từ", meaningVi: "bằng chứng, chứng từ", ipa: "/pruːf/" },
  goods: { posVi: "danh từ", meaningVi: "hàng hóa", ipa: "/ɡʊdz/" },
  conversation: { posVi: "danh từ", meaningVi: "cuộc trò chuyện, hội thoại", ipa: "/ˌkɒn.vəˈseɪ.ʃən/" },
  reply: { posVi: "danh từ / động từ", meaningVi: "câu trả lời; trả lời, phản hồi", ipa: "/rɪˈplaɪ/" },
  replies: { posVi: "danh từ", meaningVi: "các câu trả lời, phản hồi", ipa: "/rɪˈplaɪz/" },
  script: { posVi: "danh từ", meaningVi: "kịch bản, bài soạn sẵn", ipa: "/skrɪpt/" },
  scripts: { posVi: "danh từ", meaningVi: "các kịch bản, bài soạn sẵn", ipa: "/skrɪpts/" },
  event: { posVi: "danh từ", meaningVi: "sự kiện", ipa: "/ɪˈvent/" },
  concert: { posVi: "danh từ", meaningVi: "buổi hòa nhạc", ipa: "/ˈkɒn.sət/" },
  meeting: { posVi: "danh từ", meaningVi: "cuộc họp, buổi gặp", ipa: "/ˈmiː.tɪŋ/" },
  topic: { posVi: "danh từ", meaningVi: "chủ đề", ipa: "/ˈtɒp.ɪk/" },
  topics: { posVi: "danh từ", meaningVi: "các chủ đề", ipa: "/ˈtɒp.ɪks/" },
  product: { posVi: "danh từ", meaningVi: "sản phẩm", ipa: "/ˈprɒd.ʌkt/" },
  paper: { posVi: "danh từ", meaningVi: "giấy, tờ giấy; bài thi", ipa: "/ˈpeɪ.pər/" },
  piece: { posVi: "danh từ", meaningVi: "mẩu, tờ, miếng", ipa: "/piːs/" },
  place: { posVi: "danh từ", meaningVi: "nơi chốn, địa điểm, chỗ", ipa: "/pleɪs/" },
  bedroom: { posVi: "danh từ", meaningVi: "phòng ngủ", ipa: "/ˈbed.ruːm/" },
  evening: { posVi: "danh từ", meaningVi: "buổi tối", ipa: "/ˈiːv.nɪŋ/" },
  date: { posVi: "danh từ", meaningVi: "ngày tháng; cuộc hẹn", ipa: "/deɪt/" },
  dates: { posVi: "danh từ", meaningVi: "các ngày (trong lịch)", ipa: "/deɪts/" },
  hours: { posVi: "danh từ", meaningVi: "giờ đồng hồ, khung giờ", ipa: "/aʊəz/" },
  camera: { posVi: "danh từ", meaningVi: "máy ảnh", ipa: "/ˈkæm.rə/" },
  cameras: { posVi: "danh từ", meaningVi: "các máy ảnh", ipa: "/ˈkæm.rəz/" },
  photography: { posVi: "danh từ", meaningVi: "nhiếp ảnh", ipa: "/fəˈtɒɡ.rə.fi/" },
  club: { posVi: "danh từ", meaningVi: "câu lạc bộ", ipa: "/klʌb/" },
  money: { posVi: "danh từ", meaningVi: "tiền bạc", ipa: "/ˈmʌn.i/" },
  hotel: { posVi: "danh từ", meaningVi: "khách sạn", ipa: "/həʊˈtel/" },
  list: { posVi: "danh từ", meaningVi: "danh sách", ipa: "/lɪst/" },
  time: { posVi: "danh từ", meaningVi: "thời gian, thời điểm", ipa: "/taɪm/" },
  times: { posVi: "danh từ", meaningVi: "thời điểm, khung giờ; số lần", ipa: "/taɪmz/" },
  door: { posVi: "danh từ", meaningVi: "cánh cửa", ipa: "/dɔːr/" },
  doors: { posVi: "danh từ", meaningVi: "các cánh cửa", ipa: "/dɔːz/" },
  class: { posVi: "danh từ", meaningVi: "lớp học", ipa: "/klɑːs/" },
  classes: { posVi: "danh từ", meaningVi: "các lớp học", ipa: "/ˈklɑː.sɪz/" },
  video: { posVi: "danh từ", meaningVi: "video, đoạn phim", ipa: "/ˈvɪd.i.əʊ/" },
  phone: { posVi: "danh từ", meaningVi: "điện thoại", ipa: "/fəʊn/" },
  budget: { posVi: "danh từ", meaningVi: "ngân sách", ipa: "/ˈbʌdʒ.ɪt/" },
  office: { posVi: "danh từ", meaningVi: "văn phòng, công sở", ipa: "/ˈɒf.ɪs/" },
  work: { posVi: "danh từ / động từ", meaningVi: "công việc; làm việc", ipa: "/wɜːk/" },
  before: { posVi: "giới từ / liên từ", meaningVi: "trước khi", ipa: "/bɪˈfɔːr/" },
  because: { posVi: "liên từ", meaningVi: "bởi vì", ipa: "/bɪˈkɒz/" },
  between: { posVi: "giới từ", meaningVi: "ở giữa", ipa: "/bɪˈtwiːn/" },
  during: { posVi: "giới từ", meaningVi: "trong suốt (khoảng thời gian)", ipa: "/ˈdʒʊə.rɪŋ/" },
  without: { posVi: "giới từ", meaningVi: "không có, mà không", ipa: "/wɪˈðaʊt/" },
  through: { posVi: "giới từ", meaningVi: "xuyên qua, thông qua", ipa: "/θruː/" },
  however: { posVi: "trạng từ", meaningVi: "tuy nhiên", ipa: "/haʊˈev.ər/" },
  although: { posVi: "liên từ", meaningVi: "mặc dù", ipa: "/ɔːlˈðəʊ/" },
  despite: { posVi: "giới từ", meaningVi: "mặc dù, bất chấp", ipa: "/dɪˈspaɪt/" },
};

export interface ContextPhraseEntry {
  phrase: string;
  meaningVi: string;
  ipa?: string;
}

/**
 * Các cụm từ / thành ngữ / collocation cố định: khi người học bấm vào 1 từ đơn
 * nằm trong câu có chứa cụm này (VD bấm "dress" trong "attend a final dress rehearsal"),
 * khung tra từ sẽ ưu tiên hiện nghĩa của CẢ CỤM TỪ để tránh hiểu sai theo nghĩa từng chữ.
 */
export const CONTEXT_PHRASES: ContextPhraseEntry[] = [
  { phrase: "dress rehearsal", meaningVi: "buổi tổng duyệt (có đầy đủ trang phục trước giờ diễn)", ipa: "/ˌdres rɪˈhɜː.səl/" },
  { phrase: "get rid of", meaningVi: "loại bỏ, vứt bỏ, thoát khỏi", ipa: "/ɡet rɪd ɒv/" },
  { phrase: "free of charge", meaningVi: "miễn phí, không thu tiền", ipa: "/friː əv tʃɑːdʒ/" },
  { phrase: "on duty", meaningVi: "đang trong ca trực, đang làm nhiệm vụ", ipa: "/ɒn ˈdjuː.ti/" },
  { phrase: "tight deadline", meaningVi: "hạn chót gấp gáp, rất sát giờ", ipa: "/taɪt ˈded.laɪn/" },
  { phrase: "meet a tight deadline", meaningVi: "kịp hoàn thành hạn chót gấp gáp", ipa: "/miːt ə taɪt ˈded.laɪn/" },
  { phrase: "fair compromise", meaningVi: "thỏa hiệp công bằng", ipa: "/feə ˈkɒm.prə.maɪz/" },
  { phrase: "reach a fair compromise", meaningVi: "đạt được thỏa hiệp công bằng", ipa: "/riːtʃ ə feə ˈkɒm.prə.maɪz/" },
  { phrase: "staff shortage", meaningVi: "tình trạng thiếu hụt nhân sự", ipa: "/stɑːf ˈʃɔː.tɪdʒ/" },
  { phrase: "alternative venue", meaningVi: "địa điểm tổ chức sự kiện thay thế", ipa: "/ɒlˈtɜː.nə.tɪv ˈven.juː/" },
  { phrase: "heavy traffic", meaningVi: "giao thông đông đúc, kẹt xe", ipa: "/ˌhev.i ˈtræf.ɪk/" },
  { phrase: "pay close attention", meaningVi: "chú ý kỹ lưỡng, tập trung cao độ", ipa: "/peɪ kləʊs əˈten.ʃən/" },
  { phrase: "make steady progress", meaningVi: "tiến bộ đều đặn", ipa: "/meɪk ˈsted.i ˈprəʊ.ɡres/" },
  { phrase: "file a formal complaint", meaningVi: "gửi đơn khiếu nại chính thức", ipa: "/faɪl ə ˈfɔː.məl kəmˈpleɪnt/" },
  { phrase: "generous discount", meaningVi: "mức giảm giá hào phóng / ưu đãi lớn", ipa: "/ˈdʒen.ər.əs ˈdɪs.kaʊnt/" },
  { phrase: "fill out", meaningVi: "điền đầy đủ thông tin (vào biểu mẫu)", ipa: "/fɪl aʊt/" },
  { phrase: "fill in", meaningVi: "điền vào (chỗ trống, biểu mẫu)", ipa: "/fɪl ɪn/" },
  { phrase: "log into", meaningVi: "đăng nhập vào (tài khoản, hệ thống)", ipa: "/lɒɡ ˈɪn.tuː/" },
  { phrase: "log in", meaningVi: "đăng nhập", ipa: "/lɒɡ ɪn/" },
  { phrase: "on top of", meaningVi: "ngoài ra, cộng thêm lên trên", ipa: "/ɒn tɒp ɒv/" },
  { phrase: "rather than", meaningVi: "thay vì, hơn là", ipa: "/ˈrɑː.ðə ðæn/" },
  { phrase: "lead off", meaningVi: "dẫn ra / mở lối sang (các phòng dọc hành lang)", ipa: "/liːd ɒf/" },
  { phrase: "open-plan", meaningVi: "không gian mở (không vách ngăn)", ipa: "/ˌəʊ.pənˈplæn/" },
  { phrase: "full price", meaningVi: "nguyên giá (chưa giảm giá)", ipa: "/fʊl praɪs/" },
  { phrase: "safety helmet", meaningVi: "mũ bảo hộ lao động", ipa: "/ˈseɪf.ti ˈhel.mət/" },
  { phrase: "construction site", meaningVi: "công trường xây dựng", ipa: "/kənˈstrʌk.ʃən saɪt/" },
  { phrase: "in advance", meaningVi: "trước (đặt trước, báo trước)", ipa: "/ɪn ədˈvɑːns/" },
  { phrase: "out of order", meaningVi: "bị hỏng, ngừng hoạt động (máy móc)", ipa: "/aʊt əv ˈɔː.dər/" },
  { phrase: "at first glance", meaningVi: "thoạt nhìn ban đầu", ipa: "/æt fɜːst ɡlɑːns/" },
  { phrase: "in charge of", meaningVi: "phụ trách, chịu trách nhiệm về", ipa: "/ɪn tʃɑːdʒ ɒv/" },
  { phrase: "put up with", meaningVi: "chịu đựng", ipa: "/pʊt ʌp wɪð/" },
  { phrase: "make up for", meaningVi: "bù đắp cho", ipa: "/meɪk ʌp fɔːr/" },
  { phrase: "look forward to", meaningVi: "mong chờ, trông đợi", ipa: "/lʊk ˈfɔː.wəd tuː/" },
  { phrase: "take into consideration", meaningVi: "cân nhắc, xem xét kỹ lưỡng", ipa: "/teɪk ˈɪn.tuː kənˌsɪd.əˈreɪ.ʃən/" },
  { phrase: "on behalf of", meaningVi: "thay mặt cho", ipa: "/ɒn bɪˈhɑːf ɒv/" },
  { phrase: "in the foreground", meaningVi: "ở tiền cảnh (phía trước bức tranh)", ipa: "/ɪn ðə ˈfɔː.ɡraʊnd/" },
  { phrase: "cut down on", meaningVi: "cắt giảm bớt", ipa: "/kʌt daʊn ɒn/" },
  { phrase: "deal with", meaningVi: "giải quyết, xử lý", ipa: "/diːl wɪð/" },
  { phrase: "cope with", meaningVi: "đương đầu, xoay xở với", ipa: "/kəʊp wɪð/" },
  { phrase: "rely on", meaningVi: "dựa vào, phụ thuộc vào", ipa: "/rɪˈlaɪ ɒn/" },
  { phrase: "keep in touch", meaningVi: "giữ liên lạc", ipa: "/kiːp ɪn tʌtʃ/" },
  { phrase: "work out", meaningVi: "tập thể dục; tìm ra cách giải quyết", ipa: "/wɜːk aʊt/" },
  { phrase: "get used to", meaningVi: "làm quen với", ipa: "/ɡet ˈjuːst tuː/" },
  { phrase: "with regard to", meaningVi: "về vấn đề, liên quan đến", ipa: "/wɪð rɪˈɡɑːd tuː/" },
  { phrase: "as a result", meaningVi: "kết quả là, do đó", ipa: "/æz ə rɪˈzʌlt/" },
  { phrase: "on the other hand", meaningVi: "mặt khác, ngược lại", ipa: "/ɒn ði ˈʌð.ə hænd/" },
  { phrase: "in my opinion", meaningVi: "theo ý kiến của tôi", ipa: "/ɪn maɪ əˈpɪn.jən/" },
  { phrase: "call off", meaningVi: "hủy bỏ (sự kiện, lịch hẹn)", ipa: "/kɔːl ɒf/" },
  { phrase: "turn up", meaningVi: "xuất hiện, có mặt", ipa: "/tɜːn ʌp/" },
  { phrase: "come up with", meaningVi: "nghĩ ra (ý tưởng, giải pháp)", ipa: "/kʌm ʌp wɪð/" },
  { phrase: "keep up with", meaningVi: "theo kịp, bắt kịp", ipa: "/kiːp ʌp wɪð/" },
  { phrase: "eat into", meaningVi: "ăn lẹm vào, làm hao hụt (thời gian, ngân sách)", ipa: "/iːt ˈɪn.tuː/" },
  { phrase: "split the difference", meaningVi: "cưa đôi chênh lệch, thỏa hiệp mức giữa", ipa: "/splɪt ðə ˈdɪf.ər.əns/" },
  { phrase: "blur the boundary", meaningVi: "làm mờ ranh giới", ipa: "/blɜː ðə ˈbaʊn.dər.i/" },
  { phrase: "sense of belonging", meaningVi: "cảm giác gắn bó, thuộc về cộng đồng", ipa: "/sens əv bɪˈlɒŋ.ɪŋ/" },
  { phrase: "sense of achievement", meaningVi: "cảm giác thành tựu, tự hào", ipa: "/sens əv əˈtʃiːv.mənt/" },
  { phrase: "on a tight budget", meaningVi: "ngân sách eo hẹp, phải tiết kiệm", ipa: "/ɒn ə taɪt ˈbʌdʒ.ɪt/" },
  { phrase: "at your earliest convenience", meaningVi: "sớm nhất khi bạn thuận tiện (câu kết email trang trọng)", ipa: "/æt jɔːr ˈɜː.li.ɪst kənˈviː.ni.əns/" },
  { phrase: "mentally drained", meaningVi: "kiệt sức về mặt tinh thần", ipa: "/ˈmen.təl.i dreɪnd/" },
  { phrase: "face-to-face", meaningVi: "trực tiếp, gặp mặt trực tiếp", ipa: "/ˌfeɪs.təˈfeɪs/" },
  { phrase: "long-term", meaningVi: "lâu dài, dài hạn", ipa: "/ˌlɒŋˈtɜːm/" },
  { phrase: "backup plan", meaningVi: "phương án dự phòng", ipa: "/ˈbæk.ʌp plæn/" },
  { phrase: "crystal clear", meaningVi: "rõ ràng rành mạch, trong vắt", ipa: "/ˌkrɪs.təl ˈklɪər/" },
  { phrase: "clash with", meaningVi: "trùng lịch / xung đột với", ipa: "/klæʃ wɪð/" },
  { phrase: "entitled to", meaningVi: "có quyền được hưởng", ipa: "/ɪnˈtaɪ.təld tuː/" },
  { phrase: "eligible for", meaningVi: "đủ điều kiện để nhận", ipa: "/ˈel.ɪ.dʒə.bəl fɔːr/" },
];

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Kiểm tra xem từ vừa bấm có nằm trong một cụm từ cố định xuất hiện ngay trong câu ngữ cảnh hay không.
 */
export function findContextPhrase(
  clickedWord: string,
  contextSentence?: string,
  extraPhrases: ContextPhraseEntry[] = []
): ContextPhraseEntry | null {
  if (!clickedWord || !contextSentence) return null;
  const wordLow = clickedWord.trim().toLowerCase();
  if (!wordLow) return null;
  const ctxLow = contextSentence.toLowerCase();

  const candidates = [...CONTEXT_PHRASES, ...extraPhrases]
    .filter((p) => p.phrase.includes(" ") || p.phrase.includes("-"))
    .sort((a, b) => b.phrase.length - a.phrase.length);

  for (const cand of candidates) {
    const pLow = cand.phrase.toLowerCase();
    // Từ người dùng bấm phải thuộc cụm này (khớp từ nguyên hoặc dạng chia đơn giản)
    const wordsInPhrase = pLow.split(/[\s-]+/).filter(Boolean);
    const wordMatchesPhrase = wordsInPhrase.some(
      (pw) =>
        pw === wordLow ||
        wordLow === `${pw}s` ||
        wordLow === `${pw}es` ||
        wordLow === `${pw}ed` ||
        wordLow === `${pw}ing` ||
        (pw.endsWith("e") && wordLow === `${pw.slice(0, -1)}ing`)
    );
    if (!wordMatchesPhrase) continue;

    // Kiểm tra cụm đó thực sự xuất hiện trong câu ngữ cảnh
    const flexPattern = pLow
      .split(/\s+/)
      .map((part) => `${escapeRegExp(part)}\\w*`)
      .join("\\s+");
    if (new RegExp(`\\b${flexPattern}\\b`, "i").test(ctxLow)) {
      return cand;
    }
  }

  return null;
}

export function lookupCommonEnVi(word: string | null | undefined): CommonDictEntry | null {
  if (!word) return null;
  const k = word.trim().toLowerCase();
  if (!k) return null;
  if (COMMON_EN_VI[k]) return COMMON_EN_VI[k];
  if (k.endsWith("s") && k.length > 3 && COMMON_EN_VI[k.slice(0, -1)]) {
    return COMMON_EN_VI[k.slice(0, -1)];
  }
  if (k.endsWith("es") && k.length > 4 && COMMON_EN_VI[k.slice(0, -2)]) {
    return COMMON_EN_VI[k.slice(0, -2)];
  }
  if (k.endsWith("ed") && k.length > 4) {
    return COMMON_EN_VI[k.slice(0, -2)] ?? COMMON_EN_VI[k.slice(0, -1)] ?? null;
  }
  if (k.endsWith("ing") && k.length > 5) {
    return COMMON_EN_VI[k.slice(0, -3)] ?? COMMON_EN_VI[`${k.slice(0, -3)}e`] ?? null;
  }
  return null;
}
