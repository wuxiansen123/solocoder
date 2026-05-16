import React, { useState, useEffect, useRef } from 'react';
import {
  Button,
  Space,
  Avatar,
  Typography,
  Badge,
  Modal,
  message
} from 'antd';
import {
  PhoneOutlined,
  VideoCameraOutlined,
  AudioOutlined,
  AudioMutedOutlined,
  VideoCameraAddOutlined,
  DesktopOutlined,
  StopOutlined,
  UserOutlined
} from '@ant-design/icons';

const { Title, Text } = Typography;

interface VideoCallPanelProps {
  visible: boolean;
  callType: 'audio' | 'video';
  callerName: string;
  callerAvatar?: string;
  onAccept: () => void;
  onReject: () => void;
  onEnd: () => void;
  isIncoming?: boolean;
}

const VideoCallPanel: React.FC<VideoCallPanelProps> = ({
  visible,
  callType,
  callerName,
  callerAvatar,
  onAccept,
  onReject,
  onEnd,
  isIncoming = false
}) => {
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [showIncoming, setShowIncoming] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (isIncoming && visible) {
      setShowIncoming(true);
    }
  }, [isIncoming, visible]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isConnected) {
      interval = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isConnected]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleAccept = () => {
    setShowIncoming(false);
    setIsConnected(true);
    onAccept();
    message.success('通话已接通');
  };

  const handleReject = () => {
    setShowIncoming(false);
    onReject();
    message.info('通话已拒绝');
  };

  const handleEnd = () => {
    setIsConnected(false);
    setCallDuration(0);
    onEnd();
    message.info('通话已结束');
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
    message.info(isMuted ? '麦克风已开启' : '麦克风已静音');
  };

  const toggleVideo = () => {
    setIsVideoOn(!isVideoOn);
    message.info(isVideoOn ? '摄像头已关闭' : '摄像头已开启');
  };

  const toggleScreenShare = () => {
    setIsScreenSharing(!isScreenSharing);
    message.info(isScreenSharing ? '已停止屏幕共享' : '屏幕共享已开启');
  };

  if (!visible) return null;

  if (showIncoming) {
    return (
      <Modal
        open={true}
        footer={null}
        closable={false}
        centered
        width={320}
        className="incoming-call-modal"
      >
        <div className="flex flex-col items-center p-6">
          <Badge status="processing" offset={[10, -10]}>
            <Avatar size={80} src={callerAvatar} icon={<UserOutlined />} />
          </Badge>
          <Title level={4} className="mt-4 mb-2">
            {callerName}
          </Title>
          <Text type="secondary" className="mb-6">
            {callType === 'video' ? '视频来电' : '语音来电'}
          </Text>
          <div className="ringing-animation mb-6">
            <div className="wave wave1"></div>
            <div className="wave wave2"></div>
            <div className="wave wave3"></div>
          </div>
          <Space size="large">
            <Button
              type="primary"
              danger
              shape="circle"
              size="large"
              icon={<StopOutlined />}
              onClick={handleReject}
            />
            <Button
              type="primary"
              shape="circle"
              size="large"
              icon={callType === 'video' ? <VideoCameraOutlined /> : <PhoneOutlined />}
              onClick={handleAccept}
            />
          </Space>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open={true}
      footer={null}
      closable={false}
      centered
      width="80%"
      style={{ maxWidth: '900px' }}
      className="video-call-modal"
    >
      <div className="relative">
        <div className="relative w-full bg-gray-900 rounded-lg overflow-hidden" style={{ height: '500px' }}>
          {callType === 'video' && (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
          )}

          {callType === 'video' && (
            <div className="absolute bottom-4 right-4 w-40 h-28 bg-gray-800 rounded-lg overflow-hidden border-2 border-white shadow-lg">
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="absolute top-4 left-4">
            <Space>
              <Avatar size="large" src={callerAvatar} icon={<UserOutlined />} />
              <div className="text-white">
                <div className="font-semibold">{callerName}</div>
                <div className="text-sm opacity-80">
                  {isConnected ? formatDuration(callDuration) : '正在连接...'}
                </div>
              </div>
            </Space>
          </div>

          {callType === 'audio' && (
            <div className="flex flex-col items-center justify-center h-full text-white">
              <Avatar size={120} src={callerAvatar} icon={<UserOutlined />} />
              <Title level={3} className="mt-6 text-white">
                {callerName}
              </Title>
              <div className="text-xl opacity-80 mt-2">
                {isConnected ? formatDuration(callDuration) : '正在连接...'}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-center items-center py-6 bg-gray-100 rounded-b-lg">
          <Space size="middle">
            <Button
              type={isMuted ? 'default' : 'primary'}
              shape="circle"
              size="large"
              icon={isMuted ? <AudioMutedOutlined /> : <AudioOutlined />}
              onClick={toggleMute}
            />
            {callType === 'video' && (
              <Button
                type={!isVideoOn ? 'default' : 'primary'}
                shape="circle"
                size="large"
                icon={isVideoOn ? <VideoCameraOutlined /> : <VideoCameraAddOutlined />}
                onClick={toggleVideo}
              />
            )}
            {callType === 'video' && (
              <Button
                type={isScreenSharing ? 'default' : 'primary'}
                shape="circle"
                size="large"
                icon={<DesktopOutlined />}
                onClick={toggleScreenShare}
              />
            )}
            <Button
              type="primary"
              danger
              shape="circle"
              size="large"
              icon={<PhoneOutlined />}
              onClick={handleEnd}
            />
          </Space>
        </div>
      </div>
    </Modal>
  );
};

export default VideoCallPanel;
