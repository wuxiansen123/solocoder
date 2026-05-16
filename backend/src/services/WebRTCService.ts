import CallLog from '../models/CallLog';
import { generateId } from '../utils/snowflake';
import { Op } from 'sequelize';

interface CallSession {
  id: string;
  type: 'audio' | 'video' | 'conference';
  caller_id: string;
  participant_ids: string[];
  status: 'calling' | 'ringing' | 'connected' | 'missed' | 'ended' | 'rejected';
  start_time?: Date;
  end_time?: Date;
  webrtc_offers: Map<string, any>;
  webrtc_answers: Map<string, any>;
  ice_candidates: Map<string, any[]>;
}

class WebRTCService {
  private activeCalls: Map<string, CallSession> = new Map();
  private userCallMap: Map<string, string> = new Map();

  async startCall(
    callerId: string,
    participantIds: string[],
    type: 'audio' | 'video' | 'conference'
  ): Promise<CallSession> {
    const callId = generateId().toString();
    
    const callSession: CallSession = {
      id: callId,
      type,
      caller_id: callerId,
      participant_ids: participantIds,
      status: 'calling',
      webrtc_offers: new Map(),
      webrtc_answers: new Map(),
      ice_candidates: new Map()
    };

    this.activeCalls.set(callId, callSession);
    
    for (const userId of participantIds) {
      this.userCallMap.set(userId, callId);
    }
    this.userCallMap.set(callerId, callId);

    await CallLog.create({
      id: callId,
      type,
      caller_id: callerId,
      participant_ids: participantIds,
      status: 'calling'
    });

    return callSession;
  }

  async acceptCall(callId: string, userId: string): Promise<CallSession | null> {
    const call = this.activeCalls.get(callId);
    if (!call) return null;

    call.status = 'ringing';
    
    await CallLog.update(
      { status: 'ringing' },
      { where: { id: callId } }
    );

    return call;
  }

  async connectCall(callId: string): Promise<CallSession | null> {
    const call = this.activeCalls.get(callId);
    if (!call) return null;

    call.status = 'connected';
    call.start_time = new Date();
    
    await CallLog.update(
      { status: 'connected', start_time: call.start_time },
      { where: { id: callId } }
    );

    return call;
  }

  async rejectCall(callId: string, userId: string): Promise<CallSession | null> {
    const call = this.activeCalls.get(callId);
    if (!call) return null;

    call.status = 'rejected';
    
    await this.endCall(callId);
    return call;
  }

  async endCall(callId: string): Promise<void> {
    const call = this.activeCalls.get(callId);
    if (!call) return;

    call.status = 'ended';
    call.end_time = new Date();
    if (call.start_time) {
      call.duration = Math.floor((call.end_time.getTime() - call.start_time.getTime()) / 1000);
    }

    await CallLog.update(
      { 
        status: 'ended', 
        end_time: call.end_time,
        duration: call.duration
      },
      { where: { id: callId } }
    );

    for (const userId of call.participant_ids) {
      this.userCallMap.delete(userId);
    }
    this.userCallMap.delete(call.caller_id);
    this.activeCalls.delete(callId);
  }

  async markMissedCall(callId: string): Promise<void> {
    const call = this.activeCalls.get(callId);
    if (!call) return;

    call.status = 'missed';
    
    await CallLog.update(
      { status: 'missed' },
      { where: { id: callId } }
    );

    for (const userId of call.participant_ids) {
      this.userCallMap.delete(userId);
    }
    this.userCallMap.delete(call.caller_id);
    this.activeCalls.delete(callId);
  }

  setWebRTCOffer(callId: string, userId: string, offer: any): void {
    const call = this.activeCalls.get(callId);
    if (!call) return;
    call.webrtc_offers.set(userId, offer);
  }

  setWebRTCAnswer(callId: string, userId: string, answer: any): void {
    const call = this.activeCalls.get(callId);
    if (!call) return;
    call.webrtc_answers.set(userId, answer);
  }

  addICECandidate(callId: string, userId: string, candidate: any): void {
    const call = this.activeCalls.get(callId);
    if (!call) return;
    
    if (!call.ice_candidates.has(userId)) {
      call.ice_candidates.set(userId, []);
    }
    call.ice_candidates.get(userId)!.push(candidate);
  }

  getCall(callId: string): CallSession | undefined {
    return this.activeCalls.get(callId);
  }

  getUserCall(userId: string): string | undefined {
    return this.userCallMap.get(userId);
  }

  async getCallHistory(userId: string, limit: number = 50): Promise<any[]> {
    return await CallLog.findAll({
      where: {
        [Op.or]: [
          { caller_id: userId },
          { participant_ids: { [Op.contains]: [userId] } }
        ]
      },
      order: [['created_at', 'DESC']],
      limit
    });
  }
}

export default new WebRTCService();