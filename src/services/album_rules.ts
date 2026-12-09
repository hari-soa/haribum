export type AlbumType = "friends" | "group";

export const albumTypeForMemberCount = (memberCount: number): AlbumType => {
  if (!Number.isInteger(memberCount) || memberCount < 2) {
    throw new Error("An album must include at least two members");
  }
  return memberCount === 2 ? "friends" : "group";
};
