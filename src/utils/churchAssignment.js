// The imported IPUC directory reserves negative integer IDs. Legacy congregations
// have positive IDs (or just a name); the database validates official_ipuc on write.
export function hasDirectoryChurch(user) {
  const id = Number(user?.congregationId);
  return Number.isSafeInteger(id) && id < 0;
}
