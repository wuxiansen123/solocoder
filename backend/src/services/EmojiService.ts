import EmojiPack from '../models/EmojiPack';
import UserFavoriteEmoji from '../models/UserFavoriteEmoji';
import EmojiUsageStats from '../models/EmojiUsageStats';
import { generateId } from '../utils/snowflake';

interface EmojiItem {
  name: string;
  url: string;
  type: 'image' | 'gif';
}

class EmojiService {
  async createEmojiPack(
    name: string,
    createdBy: string,
    emojis: EmojiItem[],
    type: 'system' | 'custom' = 'custom'
  ): Promise<any> {
    const pack = await EmojiPack.create({
      id: generateId().toString(),
      name,
      emojis,
      type,
      status: 'published',
      created_by: createdBy
    });

    return pack;
  }

  async getEmojiPacks(type?: 'system' | 'custom'): Promise<any[]> {
    const where: any = { status: 'published' };
    if (type) {
      where.type = type;
    }

    return await EmojiPack.findAll({
      where,
      order: [['created_at', 'DESC']]
    });
  }

  async addEmojiToPack(packId: string, emoji: EmojiItem): Promise<void> {
    const pack = await EmojiPack.findByPk(packId);
    if (!pack) return;

    const emojis = [...(pack.emojis || []), emoji];
    await pack.update({ emojis });
  }

  async removeEmojiFromPack(packId: string, emojiName: string): Promise<void> {
    const pack = await EmojiPack.findByPk(packId);
    if (!pack) return;

    const emojis = (pack.emojis || []).filter((e: EmojiItem) => e.name !== emojiName);
    await pack.update({ emojis });
  }

  async addToFavorites(userId: string, emojiIdentifier: string): Promise<any> {
    try {
      const favorite = await UserFavoriteEmoji.create({
        id: generateId().toString(),
        user_id: userId,
        emoji_identifier: emojiIdentifier
      });

      await this.incrementUsage(emojiIdentifier);

      return favorite;
    } catch (error) {
      return await UserFavoriteEmoji.findOne({
        where: { user_id: userId, emoji_identifier: emojiIdentifier }
      });
    }
  }

  async removeFromFavorites(userId: string, emojiIdentifier: string): Promise<void> {
    await UserFavoriteEmoji.destroy({
      where: { user_id: userId, emoji_identifier: emojiIdentifier }
    });
  }

  async getUserFavorites(userId: string): Promise<any[]> {
    return await UserFavoriteEmoji.findAll({
      where: { user_id: userId },
      order: [['usage_count', 'DESC'], ['created_at', 'DESC']]
    });
  }

  async incrementUsage(emojiIdentifier: string): Promise<void> {
    const [stats, created] = await EmojiUsageStats.findOrBuild({
      where: { emoji_identifier: emojiIdentifier },
      defaults: {
        id: generateId().toString(),
        emoji_identifier: emojiIdentifier,
        usage_count: 1
      }
    });

    if (!created) {
      await stats.increment('usage_count');
    } else {
      await stats.save();
    }
  }

  async getPopularEmojis(limit: number = 20): Promise<any[]> {
    return await EmojiUsageStats.findAll({
      order: [['usage_count', 'DESC']],
      limit
    });
  }

  async recordEmojiUsage(emojiIdentifier: string, userId: string): Promise<void> {
    await this.incrementUsage(emojiIdentifier);

    const favorite = await UserFavoriteEmoji.findOne({
      where: { user_id: userId, emoji_identifier: emojiIdentifier }
    });

    if (favorite) {
      await favorite.increment('usage_count');
    }
  }
}

export default new EmojiService();
