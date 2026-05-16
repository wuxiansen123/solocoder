import { useState, useEffect } from 'react';
import { Table, Card, message, Button, Modal, Input } from 'antd';
import { SearchOutlined, DownloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { certificateApi } from '../services/api';
import { Certificate } from '../types';

export default function Certificates() {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(false);
  const [verifyModalVisible, setVerifyModalVisible] = useState(false);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyResult, setVerifyResult] = useState<any>(null);

  useEffect(() => {
    loadCertificates();
  }, []);

  const loadCertificates = async () => {
    setLoading(true);
    certificateApi.getMyCertificates()
      .then((response) => {
        if (response.data.code === 0) {
          setCertificates(response.data.data);
        }
      })
      .catch(() => message.error('加载证书失败'))
      .finally(() => setLoading(false));
  };

  const handleVerify = async () => {
    if (!verifyCode) {
      message.error('请输入证书编号');
      return;
    }
    certificateApi.verify(verifyCode)
      .then((response) => {
        if (response.data.code === 0) {
          setVerifyResult(response.data.data);
        } else {
          message.error(response.data.message || '验证失败');
        }
      })
      .catch(() => message.error('验证失败'));
  };

  const columns = [
    { title: '证书编号', dataIndex: 'certificate_number', key: 'certificate_number' },
    { title: '证书类型', dataIndex: 'certificate_type', key: 'certificate_type', render: (type: string) => {
        const typeMap: any = {
          completion: '结业证书',
          achievement: '荣誉证书',
          exam: '考试证书',
        };
        return typeMap[type] || type;
    } },
    { title: '标题', dataIndex: 'title', key: 'title' },
    { title: '颁发日期', dataIndex: 'issue_date', key: 'issue_date', render: (date: string) => dayjs(date).format('YYYY-MM-DD') },
    { title: '验证码', dataIndex: 'verification_code', key: 'verification_code' },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Certificate) => (
        <Button
          icon={<DownloadOutlined />}
          size="small"
          onClick={() => {
            if (record.file_url) {
              window.open(record.file_url, '_blank');
            } else {
              message.info('暂无证书文件');
            }
          }}
        >
          下载
        </Button>
      ),
    },
  ];

  return (
    <Card
      title="证书管理"
      extra={
        <Button icon={<SearchOutlined />} onClick={() => setVerifyModalVisible(true)}>
          证书验证
        </Button>
      }
    >
      <Table
        columns={columns}
        dataSource={certificates}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10 }}
      />

      <Modal
        title="证书验证"
        open={verifyModalVisible}
        onCancel={() => {
          setVerifyModalVisible(false);
          setVerifyResult(null);
          setVerifyCode('');
        }}
        footer={[
          <Button key="cancel" onClick={() => {
            setVerifyModalVisible(false);
            setVerifyResult(null);
            setVerifyCode('');
          }}>
            关闭
          </Button>,
        ]}
      >
        <Input.Search
          placeholder="请输入证书编号"
          value={verifyCode}
          onChange={(e) => setVerifyCode(e.target.value)}
          onSearch={handleVerify}
          enterButton="验证"
          style={{ marginBottom: 20 }}
        />

        {verifyResult && (
          <Card size="small" title="验证结果" style={{ background: '#f6ffed', borderColor: '#b7eb8f' }}>
            <p><strong>证书编号:</strong> {verifyResult.certificate_number}</p>
            <p><strong>证书标题:</strong> {verifyResult.title}</p>
            <p><strong>证书类型:</strong> {verifyResult.certificate_type}</p>
            <p><strong>颁发日期:</strong> {dayjs(verifyResult.issue_date).format('YYYY-MM-DD')}</p>
            <p style={{ color: '#52c41a', fontWeight: 'bold' }}>✓ 证书有效</p>
          </Card>
        )}
      </Modal>
    </Card>
  );
}
