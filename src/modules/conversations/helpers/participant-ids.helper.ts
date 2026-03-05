export const normalizeParticipantIds = (
  participantIds: string[] | undefined,
  excludeUserId?: string,
): string[] => {
  if (!participantIds) {
    return [];
  }

  const normalized = participantIds
    .map((id) => id.trim())
    .filter((id) => id.length > 0);

  const unique = Array.from(new Set(normalized));
  return excludeUserId ? unique.filter((id) => id !== excludeUserId) : unique;
};

export const hasExactParticipantSet = (
  participantIds: string[],
  expectedIds: string[],
): boolean => {
  if (participantIds.length !== expectedIds.length) {
    return false;
  }

  return expectedIds.every((id) => participantIds.includes(id));
};
