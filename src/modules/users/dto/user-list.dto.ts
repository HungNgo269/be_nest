export class UserListResponseDto {
  id: string;
  handle: string | null;
  name: string;
  avatarUrl: string | null;
  isFollowing: boolean;
}
