import { MongoClient, type Collection, type Db } from "mongodb";
import type {
  AppSettingDoc,
  CoachNoteDoc,
  ExamDailyPlanDoc,
  ExamTrackDoc,
  ExerciseDoc,
  GrammarErrorLogDoc,
  LearnerProfileDoc,
  ReviewItemDoc,
  SubmissionDoc,
} from "./schema";

const DEFAULT_MONGODB_URI = "mongodb://127.0.0.1:27017/fluentis";
const DEFAULT_DB_NAME = "fluentis";

let clientPromise: Promise<MongoClient> | null = null;
let cachedClient: MongoClient | null = null;

function resolveMongoUri(): string {
  return (process.env.MONGODB_URI || DEFAULT_MONGODB_URI).trim();
}

function resolveDbName(uri: string): string {
  if (process.env.MONGODB_DB_NAME?.trim()) {
    return process.env.MONGODB_DB_NAME.trim();
  }
  try {
    const parsed = new URL(uri);
    const pathName = parsed.pathname.replace(/^\/+/, "").trim();
    if (pathName) return pathName;
  } catch {
    /* giữ mặc định */
  }
  return DEFAULT_DB_NAME;
}

export async function getMongoClient(): Promise<MongoClient> {
  if (cachedClient) return cachedClient;
  if (!clientPromise) {
    const uri = resolveMongoUri();
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 8000,
    });
    clientPromise = client
      .connect()
      .then((connected) => {
        cachedClient = connected;
        return connected;
      })
      .catch((err) => {
        clientPromise = null;
        throw err;
      });
  }
  return clientPromise;
}

export async function getMongoDb(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(resolveDbName(resolveMongoUri()));
}

export async function closeMongoClient(): Promise<void> {
  if (cachedClient) {
    await cachedClient.close();
    cachedClient = null;
  }
  clientPromise = null;
}

export interface FluentisCollections {
  learnerProfile: Collection<LearnerProfileDoc>;
  examTracks: Collection<ExamTrackDoc>;
  examDailyPlans: Collection<ExamDailyPlanDoc>;
  exercises: Collection<ExerciseDoc>;
  submissions: Collection<SubmissionDoc>;
  grammarErrorLogs: Collection<GrammarErrorLogDoc>;
  reviewItems: Collection<ReviewItemDoc>;
  coachNotes: Collection<CoachNoteDoc>;
  appSettings: Collection<AppSettingDoc>;
}

export async function getCollections(): Promise<FluentisCollections> {
  const db = await getMongoDb();
  return {
    learnerProfile: db.collection<LearnerProfileDoc>("learner_profile"),
    examTracks: db.collection<ExamTrackDoc>("exam_tracks"),
    examDailyPlans: db.collection<ExamDailyPlanDoc>("exam_daily_plans"),
    exercises: db.collection<ExerciseDoc>("exercises"),
    submissions: db.collection<SubmissionDoc>("submissions"),
    grammarErrorLogs: db.collection<GrammarErrorLogDoc>("grammar_error_logs"),
    reviewItems: db.collection<ReviewItemDoc>("review_items"),
    coachNotes: db.collection<CoachNoteDoc>("coach_notes"),
    appSettings: db.collection<AppSettingDoc>("app_settings"),
  };
}
