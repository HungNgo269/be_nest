import {
  FriendshipStatus,
  Gender,
  MessageType,
  NotificationType,
  Prisma,
  PrismaClient,
} from '@prisma/client';

const prisma = new PrismaClient();

let idCounter = 0;

function generateId(): string {
  idCounter += 1;
  return `${Date.now()}${idCounter.toString().padStart(4, '0')}`;
}

function generateFakeEmbedding(): number[] {
  const embedding: number[] = [];
  for (let i = 0; i < 1024; i++) {
    embedding.push(Math.random() * 2 - 1);
  }
  return embedding;
}

function embeddingToSql(embedding: number[]): Prisma.Sql {
  const vectorString = `[${embedding.join(',')}]`;
  return Prisma.sql`${vectorString}`;
}

async function clearData() {
  await prisma.messageReadReceipt.deleteMany();
  await prisma.message.deleteMany();
  await prisma.conversationParticipant.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.follow.deleteMany();
  await prisma.like.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.friendship.deleteMany();
  await prisma.post.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
}

async function seedUsers() {
  const userSeeds = [
    {
      name: 'An Nguyen',
      email: 'an@example.com',
      bio: 'Backend developer and coffee lover from Hanoi',
      gender: Gender.MALE,
      avatarUrl: 'https://i.pravatar.cc/150?img=12',
      latitude: 21.0285,
      longitude: 105.8542,
    },
    {
      name: 'Binh Tran',
      email: 'binh@example.com',
      bio: 'Product designer who loves travel',
      gender: Gender.FEMALE,
      avatarUrl: 'https://i.pravatar.cc/150?img=45',
      latitude: 10.8231,
      longitude: 106.6297,
    },
    {
      name: 'Chau Le',
      email: 'chau@example.com',
      bio: 'Food photographer and content creator',
      gender: Gender.FEMALE,
      avatarUrl: 'https://i.pravatar.cc/150?img=32',
      latitude: 16.0544,
      longitude: 108.2022,
    },
    {
      name: 'Duy Pham',
      email: 'duy@example.com',
      bio: 'Gamer and software engineer',
      gender: Gender.MALE,
      avatarUrl: 'https://i.pravatar.cc/150?img=68',
      latitude: 21.0245,
      longitude: 105.8412,
    },
    {
      name: 'Em Hoang',
      email: 'em@example.com',
      bio: 'Fitness coach with a healthy lifestyle',
      gender: Gender.OTHER,
      avatarUrl: 'https://i.pravatar.cc/150?img=28',
      latitude: 10.7769,
      longitude: 106.7009,
    },
  ];

  const users: Array<{ id: string; email: string }> = [];

  for (const userSeed of userSeeds) {
    const id = generateId();
    const password = `seed_password_${id}`;
    const bioEmbedding = generateFakeEmbedding();

    await prisma.$executeRaw`
      INSERT INTO "User" (
        id,
        name,
        email,
        password,
        bio,
        "bioEmbedding",
        gender,
        "avatarUrl",
        latitude,
        longitude,
        "createdAt",
        "updatedAt"
      ) VALUES (
        ${id},
        ${userSeed.name},
        ${userSeed.email},
        ${password},
        ${userSeed.bio},
        ${embeddingToSql(bioEmbedding)}::vector,
        ${userSeed.gender}::"Gender",
        ${userSeed.avatarUrl},
        ${userSeed.latitude},
        ${userSeed.longitude},
        NOW(),
        NOW()
      )
    `;

    users.push({ id, email: userSeed.email });
  }

  return users;
}

async function seedRefreshTokens(userIds: string[]) {
  const now = Date.now();
  const tokens = await Promise.all(
    userIds.slice(0, 3).map((userId, index) =>
      prisma.refreshToken.create({
        data: {
          token: `seed_refresh_token_${userId}_${index}`,
          userId,
          expiresAt: new Date(now + (index + 7) * 24 * 60 * 60 * 1000),
          deviceInfo: index === 0 ? 'Chrome on Windows' : 'iOS Safari',
        },
      }),
    ),
  );
  return tokens;
}

async function seedFriendships(userIds: string[]) {
  const friendships = await Promise.all([
    prisma.friendship.create({
      data: {
        id: generateId(),
        senderId: userIds[0],
        receiverId: userIds[1],
        status: FriendshipStatus.ACCEPTED,
      },
    }),
    prisma.friendship.create({
      data: {
        id: generateId(),
        senderId: userIds[0],
        receiverId: userIds[2],
        status: FriendshipStatus.ACCEPTED,
      },
    }),
    prisma.friendship.create({
      data: {
        id: generateId(),
        senderId: userIds[3],
        receiverId: userIds[0],
        status: FriendshipStatus.PENDING,
      },
    }),
    prisma.friendship.create({
      data: {
        id: generateId(),
        senderId: userIds[1],
        receiverId: userIds[4],
        status: FriendshipStatus.DECLINED,
      },
    }),
  ]);

  return friendships;
}

async function seedFollows(userIds: string[]) {
  const follows = await Promise.all([
    prisma.follow.create({
      data: {
        id: generateId(),
        followerId: userIds[1],
        followingId: userIds[0],
      },
    }),
    prisma.follow.create({
      data: {
        id: generateId(),
        followerId: userIds[2],
        followingId: userIds[0],
      },
    }),
    prisma.follow.create({
      data: {
        id: generateId(),
        followerId: userIds[0],
        followingId: userIds[4],
      },
    }),
  ]);

  return follows;
}

async function seedPosts(userIds: string[]) {
  const postSeeds = [
    {
      content:
        'Trying NestJS and Prisma together. Very smooth developer experience.',
      mediaUrls: ['https://picsum.photos/800/600?random=1'],
      authorId: userIds[0],
    },
    {
      content: 'Coffee and code is still the best combo.',
      mediaUrls: [],
      authorId: userIds[0],
    },
    {
      content: 'First draft of a mobile app UI. Feedback is welcome.',
      mediaUrls: ['https://picsum.photos/800/600?random=2'],
      authorId: userIds[1],
    },
    {
      content: 'Street food tour this weekend was excellent.',
      mediaUrls: ['https://picsum.photos/800/600?random=3'],
      authorId: userIds[2],
    },
    {
      content: 'Finished a hard game boss tonight.',
      mediaUrls: [],
      authorId: userIds[3],
    },
    {
      content: 'Morning workout routine completed.',
      mediaUrls: ['https://picsum.photos/800/600?random=4'],
      authorId: userIds[4],
    },
  ];

  const posts: Array<{ id: string; authorId: string }> = [];

  for (const postSeed of postSeeds) {
    const id = generateId();
    const contentEmbedding = generateFakeEmbedding();

    await prisma.$executeRaw`
      INSERT INTO "Post" (
        id,
        content,
        "contentEmbedding",
        "mediaUrls",
        "likesCount",
        "authorId",
        "createdAt",
        "updatedAt"
      ) VALUES (
        ${id},
        ${postSeed.content},
        ${embeddingToSql(contentEmbedding)}::vector,
        ${postSeed.mediaUrls},
        0,
        ${postSeed.authorId},
        NOW(),
        NOW()
      )
    `;

    posts.push({ id, authorId: postSeed.authorId });
  }

  return posts;
}

async function seedComments(posts: Array<{ id: string }>, userIds: string[]) {
  const rootComments = await Promise.all([
    prisma.comment.create({
      data: {
        id: generateId(),
        content: 'Great stack choice. I am using this too.',
        postId: posts[0].id,
        authorId: userIds[1],
      },
    }),
    prisma.comment.create({
      data: {
        id: generateId(),
        content: 'Can you share your setup?',
        postId: posts[0].id,
        authorId: userIds[2],
      },
    }),
    prisma.comment.create({
      data: {
        id: generateId(),
        content: 'Nice composition and color balance.',
        postId: posts[2].id,
        authorId: userIds[0],
      },
    }),
  ]);

  const reply = await prisma.comment.create({
    data: {
      id: generateId(),
      content: 'Sure, I will post the repo details tonight.',
      postId: posts[0].id,
      authorId: userIds[0],
      parentId: rootComments[1].id,
    },
  });

  return [...rootComments, reply];
}

async function seedLikes(posts: Array<{ id: string }>, userIds: string[]) {
  const likes = await Promise.all([
    prisma.like.create({
      data: { id: generateId(), userId: userIds[1], postId: posts[0].id },
    }),
    prisma.like.create({
      data: { id: generateId(), userId: userIds[2], postId: posts[0].id },
    }),
    prisma.like.create({
      data: { id: generateId(), userId: userIds[3], postId: posts[0].id },
    }),
    prisma.like.create({
      data: { id: generateId(), userId: userIds[0], postId: posts[2].id },
    }),
    prisma.like.create({
      data: { id: generateId(), userId: userIds[4], postId: posts[3].id },
    }),
  ]);

  await prisma.post.update({
    where: { id: posts[0].id },
    data: { likesCount: 3 },
  });
  await prisma.post.update({
    where: { id: posts[2].id },
    data: { likesCount: 1 },
  });
  await prisma.post.update({
    where: { id: posts[3].id },
    data: { likesCount: 1 },
  });

  return likes;
}

async function seedNotifications(
  userIds: string[],
  posts: Array<{ id: string }>,
  comments: Array<{ id: string }>,
  friendships: Array<{ id: string }>,
  follows: Array<{ id: string }>,
) {
  const notifications = await Promise.all([
    prisma.notification.create({
      data: {
        id: generateId(),
        userId: userIds[0],
        type: NotificationType.LIKE,
        actorId: userIds[1],
        referenceId: posts[0].id,
        message: 'Binh liked your post',
        isRead: false,
      },
    }),
    prisma.notification.create({
      data: {
        id: generateId(),
        userId: userIds[0],
        type: NotificationType.COMMENT,
        actorId: userIds[2],
        referenceId: comments[1].id,
        message: 'Chau commented on your post',
        isRead: false,
      },
    }),
    prisma.notification.create({
      data: {
        id: generateId(),
        userId: userIds[0],
        type: NotificationType.FRIEND_REQUEST,
        actorId: userIds[3],
        referenceId: friendships[2].id,
        message: 'Duy sent a friend request',
        isRead: false,
      },
    }),
    prisma.notification.create({
      data: {
        id: generateId(),
        userId: userIds[1],
        type: NotificationType.FRIEND_ACCEPTED,
        actorId: userIds[0],
        referenceId: friendships[0].id,
        message: 'An accepted your friend request',
        isRead: true,
      },
    }),
    prisma.notification.create({
      data: {
        id: generateId(),
        userId: userIds[0],
        type: NotificationType.NEW_FOLLOWER,
        actorId: userIds[1],
        referenceId: follows[0].id,
        message: 'Binh started following you',
        isRead: false,
      },
    }),
  ]);

  return notifications;
}

async function seedMessaging(userIds: string[]) {
  const directConversation = await prisma.conversation.create({
    data: {
      id: generateId(),
      isGroup: false,
      name: null,
      avatarUrl: null,
    },
  });

  const groupConversation = await prisma.conversation.create({
    data: {
      id: generateId(),
      isGroup: true,
      name: 'Backend Team',
      avatarUrl: 'https://picsum.photos/300/300?random=10',
    },
  });

  const participants = await Promise.all([
    prisma.conversationParticipant.create({
      data: {
        id: generateId(),
        conversationId: directConversation.id,
        userId: userIds[0],
      },
    }),
    prisma.conversationParticipant.create({
      data: {
        id: generateId(),
        conversationId: directConversation.id,
        userId: userIds[1],
      },
    }),
    prisma.conversationParticipant.create({
      data: {
        id: generateId(),
        conversationId: groupConversation.id,
        userId: userIds[0],
      },
    }),
    prisma.conversationParticipant.create({
      data: {
        id: generateId(),
        conversationId: groupConversation.id,
        userId: userIds[2],
      },
    }),
    prisma.conversationParticipant.create({
      data: {
        id: generateId(),
        conversationId: groupConversation.id,
        userId: userIds[3],
      },
    }),
  ]);

  const message1 = await prisma.message.create({
    data: {
      id: generateId(),
      conversationId: directConversation.id,
      senderId: userIds[0],
      content: 'Hey, can you review my API branch today?',
      mediaUrls: [],
      messageType: MessageType.TEXT,
    },
  });

  const message2 = await prisma.message.create({
    data: {
      id: generateId(),
      conversationId: directConversation.id,
      senderId: userIds[1],
      content: 'Yes, I will check it after lunch.',
      mediaUrls: [],
      messageType: MessageType.TEXT,
      replyToId: message1.id,
    },
  });

  const message3 = await prisma.message.create({
    data: {
      id: generateId(),
      conversationId: groupConversation.id,
      senderId: userIds[2],
      content: null,
      mediaUrls: ['https://picsum.photos/900/700?random=20'],
      messageType: MessageType.IMAGE,
    },
  });

  const message4 = await prisma.message.create({
    data: {
      id: generateId(),
      conversationId: groupConversation.id,
      senderId: userIds[0],
      content: 'Looks good. Lets deploy this in staging.',
      mediaUrls: [],
      messageType: MessageType.SYSTEM,
      isEdited: true,
    },
  });

  const readReceipts = await Promise.all([
    prisma.messageReadReceipt.create({
      data: {
        id: generateId(),
        messageId: message1.id,
        userId: userIds[1],
      },
    }),
    prisma.messageReadReceipt.create({
      data: {
        id: generateId(),
        messageId: message2.id,
        userId: userIds[0],
      },
    }),
    prisma.messageReadReceipt.create({
      data: {
        id: generateId(),
        messageId: message3.id,
        userId: userIds[0],
      },
    }),
  ]);

  await prisma.conversationParticipant.update({
    where: {
      conversationId_userId: {
        conversationId: directConversation.id,
        userId: userIds[0],
      },
    },
    data: {
      lastReadAt: new Date(),
      lastReadMessageId: message2.id,
    },
  });

  await prisma.conversationParticipant.update({
    where: {
      conversationId_userId: {
        conversationId: directConversation.id,
        userId: userIds[1],
      },
    },
    data: {
      lastReadAt: new Date(),
      lastReadMessageId: message2.id,
    },
  });

  return {
    conversations: [directConversation, groupConversation],
    participants,
    messages: [message1, message2, message3, message4],
    readReceipts,
  };
}

async function main() {
  console.log('Starting seed...');

  await clearData();

  const users = await seedUsers();
  const userIds = users.map((u) => u.id);
  const refreshTokens = await seedRefreshTokens(userIds);
  const friendships = await seedFriendships(userIds);
  const follows = await seedFollows(userIds);
  const posts = await seedPosts(userIds);
  const comments = await seedComments(posts, userIds);
  const likes = await seedLikes(posts, userIds);
  const notifications = await seedNotifications(
    userIds,
    posts,
    comments,
    friendships,
    follows,
  );
  const messaging = await seedMessaging(userIds);

  console.log('Seed completed successfully.');
  console.log('Summary:');
  console.log(`- Users: ${users.length}`);
  console.log(`- RefreshTokens: ${refreshTokens.length}`);
  console.log(`- Friendships: ${friendships.length}`);
  console.log(`- Follows: ${follows.length}`);
  console.log(`- Posts: ${posts.length}`);
  console.log(`- Comments: ${comments.length}`);
  console.log(`- Likes: ${likes.length}`);
  console.log(`- Notifications: ${notifications.length}`);
  console.log(`- Conversations: ${messaging.conversations.length}`);
  console.log(`- ConversationParticipants: ${messaging.participants.length}`);
  console.log(`- Messages: ${messaging.messages.length}`);
  console.log(`- MessageReadReceipts: ${messaging.readReceipts.length}`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
