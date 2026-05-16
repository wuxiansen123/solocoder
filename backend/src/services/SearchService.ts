import { Sequelize, Op } from 'sequelize';
import Message from '../models/Message';
import User from '../models/User';
import Conversation from '../models/Conversation';
import nodejieba from 'nodejieba';

interface SearchParams {
  query: string;
  userId: string;
  conversationId?: string;
  limit?: number;
  offset?: number;
}

interface SearchResult {
  messages: any[];
  total: number;
  suggestions: string[];
}

class SearchService {
  private recentSearches: Map<string, { query: string; count: number; lastUsed: Date }>;

  constructor() {
    this.recentSearches = new Map();
    this.initializeJieba();
  }

  private initializeJieba(): void {
    try {
      console.log('Jieba 分词器已初始化');
    } catch (error) {
      console.error('Jieba 初始化失败:', error);
    }
  }

  private tokenizeChinese(text: string): string[] {
    try {
      const words = nodejieba.cut(text, true);
      const filtered = words.filter(w => w.length >= 2 && !/\s+/.test(w));
      return [...new Set(filtered)];
    } catch (error) {
      console.error('分词失败:', error);
      return text.split('').filter(c => c.trim().length > 0);
    }
  }

  private buildTsQuery(tokens: string[]): string {
    return tokens.map(t => `${t}:*`).join(' & ');
  }

  private getTextFromContent(content: any): string {
    if (!content) return '';
    if (typeof content === 'string') return content;
    if (content.text) return content.text;
    if (content.caption) return content.caption;
    return '';
  }

  public async searchMessages(params: SearchParams): Promise<SearchResult> {
    const { query, userId, conversationId, limit = 20, offset = 0 } = params;

    if (!query.trim()) {
      return { messages: [], total: 0, suggestions: [] };
    }

    this.updateRecentSearches(query);

    const tokens = this.tokenizeChinese(query);
    console.log(`搜索 "${query}" -> 分词结果: ${tokens.join(', ')}`);

    const userConversations = await Conversation.findAll({
      include: [{
        model: User,
        as: 'members',
        where: { id: userId },
        attributes: []
      }],
      attributes: ['id']
    });

    const conversationIds = userConversations.map(c => c.id);

    const whereClause: any = {
      conversation_id: { [Op.in]: conversationIds }
    };

    if (conversationId) {
      whereClause.conversation_id = conversationId;
    }

    let results: any[] = [];
    let total = 0;

    if (tokens.length > 0) {
      try {
        const tsQuery = this.buildTsQuery(tokens);
        
        [results, total] = await Promise.all([
          Message.findAll({
            where: {
              ...whereClause,
              [Op.and]: Sequelize.literal(`
                to_tsvector('english', COALESCE(content->>'text', '')) @@ to_tsquery('english', '${tsQuery}')
              `)
            },
            include: [
              {
                model: User,
                as: 'sender',
                attributes: ['id', 'username', 'nickname', 'avatar_url']
              },
              {
                model: Conversation,
                as: 'conversation',
                attributes: ['id', 'name', 'type']
              }
            ],
            order: [['created_at', 'DESC']],
            limit,
            offset
          }),
          Message.count({
            where: {
              ...whereClause,
              [Op.and]: Sequelize.literal(`
                to_tsvector('english', COALESCE(content->>'text', '')) @@ to_tsquery('english', '${tsQuery}')
              `)
            }
          })
        ]);

        if (results.length === 0) {
          console.log('英文分词无结果，尝试模糊匹配...');
          [results, total] = await this.searchWithFuzzyMatch(whereClause, query, limit, offset);
        }
      } catch (error) {
        console.error('全文搜索失败，回退到模糊匹配:', error);
        [results, total] = await this.searchWithFuzzyMatch(whereClause, query, limit, offset);
      }
    } else {
      [results, total] = await this.searchWithFuzzyMatch(whereClause, query, limit, offset);
    }

    const suggestions = this.generateSuggestions(query, tokens);

    return {
      messages: results.map(msg => msg.toJSON()),
      total,
      suggestions
    };
  }

  private async searchWithFuzzyMatch(whereClause: any, query: string, limit: number, offset: number): Promise<[any[], number]> {
    const searchPattern = `%${query}%`;
    
    return Promise.all([
      Message.findAll({
        where: {
          ...whereClause,
          [Op.and]: Sequelize.literal(`
            COALESCE(content->>'text', '') LIKE '${searchPattern}'
          `)
        },
        include: [
          {
            model: User,
            as: 'sender',
            attributes: ['id', 'username', 'nickname', 'avatar_url']
          },
          {
            model: Conversation,
            as: 'conversation',
            attributes: ['id', 'name', 'type']
          }
        ],
        order: [['created_at', 'DESC']],
        limit,
        offset
      }),
      Message.count({
        where: {
          ...whereClause,
          [Op.and]: Sequelize.literal(`
            COALESCE(content->>'text', '') LIKE '${searchPattern}'
          `)
        }
      })
    ]);
  }

  private updateRecentSearches(query: string): void {
    const normalized = query.toLowerCase().trim();
    const existing = this.recentSearches.get(normalized);
    
    if (existing) {
      existing.count++;
      existing.lastUsed = new Date();
    } else {
      this.recentSearches.set(normalized, {
        query,
        count: 1,
        lastUsed: new Date()
      });
    }

    if (this.recentSearches.size > 100) {
      const sorted = Array.from(this.recentSearches.entries())
        .sort((a, b) => b[1].lastUsed.getTime() - a[1].lastUsed.getTime());
      
      for (let i = 50; i < sorted.length; i++) {
        this.recentSearches.delete(sorted[i][0]);
      }
    }
  }

  private generateSuggestions(query: string, tokens: string[]): string[] {
    const suggestions: string[] = [];
    
    for (const [, data] of this.recentSearches.entries()) {
      if (data.query.toLowerCase().includes(query.toLowerCase()) ||
          tokens.some(t => data.query.toLowerCase().includes(t.toLowerCase()))) {
        suggestions.push(data.query);
      }
    }

    return suggestions
      .sort((a, b) => {
        const aData = this.recentSearches.get(a.toLowerCase());
        const bData = this.recentSearches.get(b.toLowerCase());
        return (bData?.count || 0) - (aData?.count || 0);
      })
      .slice(0, 5);
  }

  public async searchUsers(query: string, limit: number = 10): Promise<any[]> {
    if (!query.trim()) return [];

    return User.findAll({
      where: {
        [Op.or]: [
          { username: { [Op.like]: `%${query}%` } },
          { nickname: { [Op.like]: `%${query}%` } },
          { email: { [Op.like]: `%${query}%` } }
        ]
      },
      attributes: ['id', 'username', 'nickname', 'avatar_url'],
      limit
    });
  }

  public getRecentSearches(limit: number = 10): string[] {
    return Array.from(this.recentSearches.entries())
      .sort((a, b) => b[1].lastUsed.getTime() - a[1].lastUsed.getTime())
      .slice(0, limit)
      .map(([, data]) => data.query);
  }

  public clearRecentSearches(): void {
    this.recentSearches.clear();
  }

  public async searchConversations(query: string, userId: string): Promise<any[]> {
    const tokens = this.tokenizeChinese(query);
    
    const userConversations = await Conversation.findAll({
      include: [
        {
          model: User,
          as: 'members',
          where: { id: userId },
          attributes: []
        },
        {
          model: User,
          as: 'creator',
          attributes: ['id', 'username', 'nickname']
        }
      ],
      where: {
        [Op.or]: [
          { name: { [Op.like]: `%${query}%` } },
          ...tokens.map(t => ({
            name: { [Op.like]: `%${t}%` }
          }))
        ]
      },
      attributes: ['id', 'name', 'type', 'avatar_url'],
      limit: 10
    });

    return userConversations.map(c => c.toJSON());
  }
}

export const searchService = new SearchService();
export default searchService;
