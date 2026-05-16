import AssignmentSubmission from '../models/AssignmentSubmission';

class PlagiarismService {
  // 计算64位SimHash指纹
  public computeSimHash(text: string): string {
    const tokens = this.tokenize(text);
    const vector: number[] = new Array(64).fill(0);

    for (const token of tokens) {
      const hash = this.computeHash(token);
      for (let i = 0; i < 64; i++) {
        const bitmask = BigInt(1) << BigInt(i);
        if ((hash & bitmask) !== BigInt(0)) {
          vector[i] += 1;
        } else {
          vector[i] -= 1;
        }
      }
    }

    let fingerprint = BigInt(0);
    for (let i = 0; i < 64; i++) {
      if (vector[i] > 0) {
        fingerprint |= BigInt(1) << BigInt(i);
      }
    }

    return fingerprint.toString(16).padStart(16, '0');
  }

  // 计算两个SimHash指纹的汉明距离
  public hammingDistance(hash1: string, hash2: string): number {
    const bigInt1 = BigInt(`0x${hash1}`);
    const bigInt2 = BigInt(`0x${hash2}`);
    const xor = bigInt1 ^ bigInt2;
    return this.countSetBits(xor);
  }

  // 计算相似度百分比
  public similarityPercentage(hash1: string, hash2: string): number {
    const distance = this.hammingDistance(hash1, hash2);
    return Math.round(((64 - distance) / 64) * 100);
  }

  // 检查作业是否存在抄袭
  public async checkPlagiarism(
    assignmentId: string,
    userId: string,
    content: string
  ): Promise<{ hasPlagiarism: boolean; similarityScore: number; matchedSubmissions: any[] }> {
    const fingerprint = this.computeSimHash(content);

    // 查询同一作业下的其他提交
    const otherSubmissions = await AssignmentSubmission.findAll({
      where: {
        assignment_id: assignmentId,
        user_id: { [Symbol.for('ne') as any]: userId },
        simhash_fingerprint: { [Symbol.for('ne') as any]: null },
      },
      attributes: ['id', 'user_id', 'simhash_fingerprint', 'submission_time'],
    });

    const matchedSubmissions: any[] = [];
    let maxSimilarity = 0;

    for (const submission of otherSubmissions) {
      if (submission.simhash_fingerprint) {
        const similarity = this.similarityPercentage(
          fingerprint,
          submission.simhash_fingerprint
        );
        if (similarity >= 80) {
          // 80%相似度阈值
          matchedSubmissions.push({
            submission_id: submission.id,
            user_id: submission.user_id,
            similarity_score: similarity,
            submission_time: submission.submission_time,
          });
          maxSimilarity = Math.max(maxSimilarity, similarity);
        }
      }
    }

    return {
      hasPlagiarism: maxSimilarity >= 80,
      similarityScore: maxSimilarity,
      matchedSubmissions,
    };
  }

  // 分词处理
  private tokenize(text: string): string[] {
    // 简单的分词：按空格和标点符号分割，去重，过滤停用词
    const cleanText = text.toLowerCase().replace(/[^\w\s\u4e00-\u9fa5]/g, ' ');
    const words = cleanText.split(/\s+/).filter((word) => word.length > 1);
    const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', '是', '的', '了', '和', '与', '或']);
    return words.filter((word) => !stopWords.has(word));
  }

  // 计算简单的64位哈希
  private computeHash(text: string): bigint {
    let hash = BigInt(0);
    for (let i = 0; i < text.length; i++) {
      const char = text.charCodeAt(i);
      hash = ((hash << BigInt(5)) - hash) + BigInt(char);
      hash = hash & hash; // Convert to 32bit integer
    }

    // 扩展到64位
    let hash64 = hash;
    for (let i = 0; i < text.length; i++) {
      const char = text.charCodeAt(i);
      hash64 = ((hash64 << BigInt(7)) - hash64) + BigInt(char);
    }

    return hash64;
  }

  // 计算二进制中1的位数
  private countSetBits(n: bigint): number {
    let count = 0;
    while (n > BigInt(0)) {
      count += Number(n & BigInt(1));
      n = n >> BigInt(1);
    }
    return count;
  }
}

export default new PlagiarismService();
