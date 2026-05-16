import React, { useEffect, useState } from 'react';
import { Card, Button, Table, Space, Tag, Input, Select, DatePicker, message } from 'antd';
import { SearchOutlined, ReloadOutlined } from '@ant-design/icons';
import { AuditLog as AuditLogType } from '../types';
import { auditApi } from '../services/api';
import dayjs from 'dayjs';

const { Search } = Input;
const { Option } = Select;
const { RangePicker } = DatePicker;

const AuditLogPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogType[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 20, total: 0 });
  const [filters, setFilters] = useState<any>({});

  const fetchLogs = async (params?: any) => {
    setLoading(true);
    try {
      const response = await auditApi.getLogs({
        page: pagination.current,
        pageSize: pagination.pageSize,
        ...params,
      });
      if (response.data.code === 0) {
        setLogs(response.data.data.logs);
        setPagination({
          ...pagination,
          total: response.data.data.pagination.total,
        });
      }
    } catch (error) {
      message.error('获取审计日志失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [pagination.current, pagination.pageSize]);

  const handleSearch = (value: string) => {
    fetchLogs({ search: value });
  };

  const handleDateChange = (dates: any) => {
    if (dates && dates[0] && dates[1]) {
      setFilters({
        ...filters,
        start_date: dates[0].toISOString(),
        end_date: dates[1].toISOString(),
      });
    }
  };

  const handleTableChange = (pagination: any) => {
    setPagination({
      current: pagination.current,
      pageSize: pagination.pageSize,
      total: pagination.total,
    });
  };

  const columns = [
    {
      title: '操作类型',
      dataIndex: 'operation_type',
      key: 'operation_type',
      width: 150,
      render: (type: string) => <Tag color="blue">{type}</Tag>,
    },
    {
      title: '操作人',
      key: 'operator',
      width: 120,
      render: (_: any, record: AuditLogType) => {
        return record.operator?.username || '-';
      },
    },
    {
      title: 'IP地址',
      dataIndex: 'ip_address',
      key: 'ip_address',
      width: 130,
    },
    {
      title: '操作详情',
      dataIndex: 'operation_details',
      key: 'operation_details',
      render: (details: any) => (
        <pre className="bg-gray-50 p-2 rounded text-xs overflow-x-auto">
          {JSON.stringify(details, null, 2)}
        </pre>
      ),
    },
    {
      title: '操作时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 180,
      render: (date: string) => new Date(date).toLocaleString(),
      sorter: true,
    },
  ];

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">审计日志</h2>
        <Space>
          <RangePicker
            showTime
            placeholder={['开始时间', '结束时间']}
            onChange={handleDateChange}
          />
          <Search
            placeholder="搜索操作"
            allowClear
            enterButton={<SearchOutlined />}
            onSearch={handleSearch}
            style={{ width: 300 }}
          />
          <Button icon={<ReloadOutlined />} onClick={() => fetchLogs()}>
            刷新
          </Button>
        </Space>
      </div>

      <Card>
        <Table
          columns={columns}
          dataSource={logs}
          rowKey="id"
          loading={loading}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`,
          }}
          onChange={handleTableChange}
          scroll={{ x: 1000 }}
        />
      </Card>
    </div>
  );
};

export default AuditLogPage;
