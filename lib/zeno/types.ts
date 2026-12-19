export type TrialType = "FREE" | "PAID";
export type Protocol = "VLESS" | "TROJAN" | "JSON";
export type TrialStatus = "ACTIVE" | "OFF" | "SUSPENDED" | "DELETED" | "REVOKED";
export type DataUnit = "B" | "KB" | "MB" | "GB" | "TB" | "Unlimited";

export type ServerProfile = {
  target: string;
  port: number;
  uuid?: string;
  password?: string;
  sni?: string;
  payload?: string;
  proxy?: string;
  path?: string;
  headerHost?: string;
};

export type Trial = {
  trialId: string;
  trialName: string;
  trialType: TrialType;
  deviceLocked: boolean;
  deviceId: string;
  expiry: string;
  protocol: Protocol;
  primary: ServerProfile;
  backup?: ServerProfile;
  /** Optional complete configuration bundled by newer trial issuers. */
  xrayConfig?: string | Record<string, unknown>;
  dataLimitBytes: number | null;
  status: TrialStatus;
  importedAt: string;
  usedBytes: number;
  uploadBytes: number;
  downloadBytes: number;
  sourceCode?: string;
};

export type TrialPayload = Omit<Trial, "importedAt" | "usedBytes" | "uploadBytes" | "downloadBytes"> & {
  nonce: string;
};

export type UsageReport = {
  deviceId: string;
  trialId: string;
  trialName: string;
  connected: boolean;
  uploadBytes: number;
  downloadBytes: number;
  totalUsedBytes: number;
  dataLeftBytes: number | null;
  timestamp: string;
};

export type UpdateNotice = {
  id: string;
  title: string;
  body: string;
  timestamp: string;
  code?: string;
};

export type Complaint = {
  deviceId: string;
  phone: string;
  text: string;
  timestamp: string;
};

export type OperatorTrial = Trial & {
  createdAt: string;
  importedCount: number;
  connectedCount: number;
  reports: UsageReport[];
};

export type OperatorState = {
  password: string;
  loggedIn: boolean;
  trials: OperatorTrial[];
  bannedDevices: { deviceId: string; reason: string; timestamp: string }[];
  updates: UpdateNotice[];
  complaints: Complaint[];
  history: string[];
};
