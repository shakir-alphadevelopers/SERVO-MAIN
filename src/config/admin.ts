export const ADMIN_EMAILS = [
    "paulsrubenis@gmail.com",
    "demo@adpilot.ai",
    "deniss.osins@gmail.com"
];

export const ADMIN_UIDS = [
    "Poz2W4CYm6MqgdQbtZQUKwI39uH2", // Pauls
    "iea6p9PbhHYFO2Zv4HzJ8XCyVwv2"  // Deniss
];

export const isAdmin = (email?: string | null): boolean => {
    if (!email) return false;
    return ADMIN_EMAILS.includes(email);
};

export const isAdminUid = (uid?: string | null): boolean => {
    if (!uid) return false;
    return ADMIN_UIDS.includes(uid);
};

export const BETA_EMAILS = [
    "paulsrubenis@gmail.com",
    "demo@adpilot.ai",
    "deniss.osins@gmail.com"
];

export const isBeta = (email?: string | null): boolean => {
    if (!email) return false;
    return BETA_EMAILS.includes(email) || ADMIN_EMAILS.includes(email);
};
