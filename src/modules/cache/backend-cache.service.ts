import { Injectable } from '@nestjs/common';
import { CacheMetricsService } from 'src/infrastructure/cache/cache-metrics.service';
import { CacheService } from 'src/infrastructure/cache/cache.service';

@Injectable()
export class BackendCacheService {
  constructor(
    private readonly cache: CacheService,
    private readonly metrics: CacheMetricsService,
  ) {}

  isEnabled(): boolean {
    return this.cache.isEnabled();
  }

  async invalidatePostsProjection() {
    await this.cache.invalidate([this.getPostsProjectionNamespace()]);
  }

  async invalidateUsersDirectory() {
    await this.cache.invalidate([this.getUsersDirectoryNamespace()]);
  }

  async invalidateUserProfile(userId: string) {
    await this.cache.invalidate([this.getUserProfileNamespace(userId)]);
  }

  async invalidateUserProfiles(userIds: Iterable<string>) {
    await this.cache.invalidate(
      [...new Set(userIds)].map((userId) =>
        this.getUserProfileNamespace(userId),
      ),
    );
  }

  async invalidateComments() {
    await this.cache.invalidate([this.getCommentsNamespace()]);
  }

  async invalidateLikes() {
    await this.cache.invalidate([this.getLikesNamespace()]);
  }

  async invalidateFollowers(userId: string) {
    await this.cache.invalidate([this.getFollowersNamespace(userId)]);
  }

  async invalidateFollowing(userId: string) {
    await this.cache.invalidate([this.getFollowingNamespace(userId)]);
  }

  async invalidateFriends(userId: string) {
    await this.cache.invalidate([this.getFriendsNamespace(userId)]);
  }

  async invalidatePendingFriendRequests(userId: string) {
    await this.cache.invalidate([
      this.getPendingFriendRequestsNamespace(userId),
    ]);
  }

  async invalidateConversationList(userId: string) {
    await this.cache.invalidate([this.getConversationListNamespace(userId)]);
  }

  async invalidateConversationLists(userIds: Iterable<string>) {
    await this.cache.invalidate(
      [...new Set(userIds)].map((userId) =>
        this.getConversationListNamespace(userId),
      ),
    );
  }

  async invalidateConversationDetail(conversationId: string) {
    await this.cache.invalidate([
      this.getConversationDetailNamespace(conversationId),
    ]);
  }

  async invalidateConversationMessages(conversationId: string) {
    await this.cache.invalidate([
      this.getConversationMessagesNamespace(conversationId),
    ]);
  }

  async invalidateMessageDetail(messageId: string) {
    await this.cache.invalidate([this.getMessageDetailNamespace(messageId)]);
  }

  async invalidateSearchPosts() {
    await this.cache.invalidate([this.getSearchPostsNamespace()]);
  }

  async invalidateSearchUsers() {
    await this.cache.invalidate([this.getSearchUsersNamespace()]);
  }

  getMetricsSnapshot() {
    return this.metrics.getSnapshot();
  }

  getPostsProjectionNamespace(): string {
    return 'posts:projection';
  }

  getUsersDirectoryNamespace(): string {
    return 'users:directory';
  }

  getUserProfileNamespace(userId: string): string {
    return `users:profile:${userId}`;
  }

  getCommentsNamespace(): string {
    return 'comments:data';
  }

  getLikesNamespace(): string {
    return 'likes:data';
  }

  getFollowersNamespace(userId: string): string {
    return `follows:followers:${userId}`;
  }

  getFollowingNamespace(userId: string): string {
    return `follows:following:${userId}`;
  }

  getFriendsNamespace(userId: string): string {
    return `friends:list:${userId}`;
  }

  getPendingFriendRequestsNamespace(userId: string): string {
    return `friends:pending:${userId}`;
  }

  getConversationListNamespace(userId: string): string {
    return `conversations:list:${userId}`;
  }

  getConversationDetailNamespace(conversationId: string): string {
    return `conversations:detail:${conversationId}`;
  }

  getConversationMessagesNamespace(conversationId: string): string {
    return `messages:list:${conversationId}`;
  }

  getMessageDetailNamespace(messageId: string): string {
    return `messages:detail:${messageId}`;
  }

  getSearchPostsNamespace(): string {
    return 'search:posts';
  }

  getSearchUsersNamespace(): string {
    return 'search:users';
  }
}
