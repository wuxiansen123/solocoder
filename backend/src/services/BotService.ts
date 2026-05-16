import Bot from '../models/Bot';
import User from '../models/User';
import webSocketService from './WebSocketService';
import { generateId } from '../utils/snowflake';
import axios from 'axios';

interface BotCommand {
  command: string;
  description: string;
  handler?: string;
}

interface CardButton {
  text: string;
  value: string;
  style?: 'primary' | 'default' | 'danger';
}

interface CardMessage {
  title: string;
  description?: string;
  image_url?: string;
  buttons?: CardButton[];
  fields?: { name: string; value: string }[];
}

class BotService {
  private botWebhooks: Map<string, string> = new Map();

  async createBot(
    name: string,
    description: string,
    createdBy: string,
    permissions: string[] = ['send_message']
  ): Promise<any> {
    const botUser = await User.create({
      id: generateId().toString(),
      username: `bot_${Date.now()}`,
      nickname: name,
      role: 'bot',
      is_active: true
    });

    const bot = await Bot.create({
      id: generateId().toString(),
      api_app_id: generateId().toString(),
      user_id: botUser.id,
      name,
      description,
      commands: [],
      permissions,
      status: 'active',
      rate_limit: 60,
      created_by: createdBy
    });

    return { bot, user: botUser };
  }

  async setWebhook(botId: string, webhookUrl: string, secret?: string): Promise<void> {
    const bot = await Bot.findByPk(botId);
    if (!bot) return;

    await bot.update({ webhook_url: webhookUrl, webhook_secret: secret });
    this.botWebhooks.set(botId, webhookUrl);
  }

  async registerCommand(botId: string, command: BotCommand): Promise<void> {
    const bot = await Bot.findByPk(botId);
    if (!bot) return;

    const commands = [...(bot.commands || []), command];
    await bot.update({ commands });
  }

  async sendTextMessage(botId: string, conversationId: string, text: string): Promise<void> {
    const bot = await Bot.findByPk(botId);
    if (!bot) return;

    const message = {
      id: generateId().toString(),
      conversation_id: conversationId,
      sender_id: bot.user_id,
      type: 'text',
      content: { text },
      status: 'sent',
      created_at: new Date()
    };

    webSocketService.sendToUser(BigInt(conversationId), {
      type: 'message',
      data: message
    });
  }

  async sendCardMessage(botId: string, conversationId: string, card: CardMessage): Promise<void> {
    const bot = await Bot.findByPk(botId);
    if (!bot) return;

    const message = {
      id: generateId().toString(),
      conversation_id: conversationId,
      sender_id: bot.user_id,
      type: 'card',
      content: card,
      status: 'sent',
      created_at: new Date()
    };

    webSocketService.sendToUser(BigInt(conversationId), {
      type: 'message',
      data: message
    });
  }

  async handleMessageEvent(conversationId: string, senderId: string, message: any): Promise<void> {
    const bots = await Bot.findAll({ where: { status: 'active' } });

    for (const bot of bots) {
      if (bot.webhook_url) {
        try {
          await axios.post(bot.webhook_url, {
            event: 'message',
            conversation_id: conversationId,
            sender_id: senderId,
            message: message,
            timestamp: Date.now()
          }, {
            headers: {
              'X-Bot-Signature': this.generateSignature(bot.webhook_secret, JSON.stringify(message)),
              'Content-Type': 'application/json'
            },
            timeout: 5000
          });
        } catch (error) {
          console.error(`Bot webhook failed for bot ${bot.id}:`, error);
        }
      }
    }
  }

  async handleCardInteraction(
    conversationId: string,
    userId: string,
    botId: string,
    buttonValue: string
  ): Promise<void> {
    const bot = await Bot.findByPk(botId);
    if (!bot || !bot.webhook_url) return;

    try {
      await axios.post(bot.webhook_url, {
        event: 'card_interaction',
        conversation_id: conversationId,
        user_id: userId,
        button_value: buttonValue,
        timestamp: Date.now()
      }, {
        headers: {
          'X-Bot-Signature': this.generateSignature(bot.webhook_secret, buttonValue),
          'Content-Type': 'application/json'
        },
        timeout: 5000
      });
    } catch (error) {
      console.error(`Bot card interaction webhook failed for bot ${botId}:`, error);
    }
  }

  parseSlashCommands(text: string): { command: string; args: string[] } | null {
    if (!text.startsWith('/')) return null;

    const parts = text.substring(1).split(' ');
    const command = parts[0];
    const args = parts.slice(1);

    return { command, args };
  }

  async processCommand(
    conversationId: string,
    userId: string,
    command: string,
    args: string[]
  ): Promise<void> {
    const bots = await Bot.findAll({ where: { status: 'active' } });

    for (const bot of bots) {
      const hasCommand = bot.commands?.some((c: BotCommand) => c.command === command);
      if (hasCommand && bot.webhook_url) {
        try {
          await axios.post(bot.webhook_url, {
            event: 'slash_command',
            conversation_id: conversationId,
            user_id: userId,
            command: command,
            args: args,
            timestamp: Date.now()
          }, {
            headers: {
              'X-Bot-Signature': this.generateSignature(bot.webhook_secret, command),
              'Content-Type': 'application/json'
            },
            timeout: 5000
          });
        } catch (error) {
          console.error(`Bot command webhook failed for bot ${bot.id}:`, error);
        }
      }
    }
  }

  private generateSignature(secret: string | undefined, payload: string): string {
    if (!secret) return '';
    const crypto = require('crypto');
    return crypto.createHmac('sha256', secret).update(payload).digest('hex');
  }

  async getBotById(botId: string): Promise<any> {
    return await Bot.findByPk(botId);
  }

  async getBotByUserId(userId: string): Promise<any> {
    return await Bot.findOne({ where: { user_id: userId } });
  }

  async getAllBots(): Promise<any[]> {
    return await Bot.findAll({ where: { status: 'active' } });
  }
}

export default new BotService();
