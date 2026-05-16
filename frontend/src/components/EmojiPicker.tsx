import React, { useState } from 'react';
import { Tabs, Input, Tooltip } from 'antd';
import { SearchOutlined } from '@ant-design/icons';

interface EmojiData {
  [category: string]: { emoji: string; name: string }[];
}

const EMOJI_PICKER_DATA: EmojiData = {
  '表情': [
    { emoji: '😀', name: 'grinning face' },
    { emoji: '😃', name: 'grinning face with big eyes' },
    { emoji: '😄', name: 'grinning face with smiling eyes' },
    { emoji: '😁', name: 'beaming face with smiling eyes' },
    { emoji: '😆', name: 'grinning squinting face' },
    { emoji: '😅', name: 'grinning face with sweat' },
    { emoji: '🤣', name: 'rolling on the floor laughing' },
    { emoji: '😂', name: 'face with tears of joy' },
    { emoji: '🙂', name: 'slightly smiling face' },
    { emoji: '🙃', name: 'upside-down face' },
    { emoji: '😉', name: 'winking face' },
    { emoji: '😊', name: 'smiling face with smiling eyes' },
    { emoji: '😇', name: 'smiling face with halo' },
    { emoji: '🥰', name: 'smiling face with hearts' },
    { emoji: '😍', name: 'smiling face with heart-eyes' },
    { emoji: '🤩', name: 'star-struck' },
    { emoji: '😘', name: 'face blowing a kiss' },
    { emoji: '😗', name: 'kissing face' },
    { emoji: '😚', name: 'kissing face with closed eyes' },
    { emoji: '😙', name: 'kissing face with smiling eyes' },
    { emoji: '🥲', name: 'smiling face with tear' },
    { emoji: '😋', name: 'face savoring food' },
    { emoji: '😛', name: 'face with tongue' },
    { emoji: '😜', name: 'winking face with tongue' },
    { emoji: '🤪', name: 'zany face' },
    { emoji: '😝', name: 'squinting face with tongue' },
    { emoji: '🤑', name: 'money-mouth face' },
    { emoji: '🤗', name: 'hugging face' },
    { emoji: '🤭', name: 'face with hand over mouth' },
    { emoji: '🤫', name: 'shushing face' },
    { emoji: '🤔', name: 'thinking face' },
    { emoji: '🤐', name: 'zipper-mouth face' },
    { emoji: '🤨', name: 'face with raised eyebrow' },
    { emoji: '😐', name: 'neutral face' },
    { emoji: '😑', name: 'expressionless face' },
    { emoji: '😶', name: 'face without mouth' },
    { emoji: '😏', name: 'smirking face' },
    { emoji: '😒', name: 'unamused face' },
    { emoji: '🙄', name: 'face with rolling eyes' },
    { emoji: '😬', name: 'grimacing face' },
    { emoji: '🤥', name: 'lying face' },
    { emoji: '😌', name: 'relieved face' },
    { emoji: '😔', name: 'pensive face' },
    { emoji: '😪', name: 'sleepy face' },
    { emoji: '😴', name: 'sleeping face' },
    { emoji: '😷', name: 'face with medical mask' },
    { emoji: '🤒', name: 'face with thermometer' },
    { emoji: '🤕', name: 'face with head-bandage' },
    { emoji: '🤢', name: 'nauseated face' },
    { emoji: '🤮', name: 'face vomiting' },
    { emoji: '🤧', name: 'sneezing face' },
    { emoji: '🥵', name: 'hot face' },
    { emoji: '🥶', name: 'cold face' },
    { emoji: '🥴', name: 'woozy face' },
    { emoji: '😵', name: 'dizzy face' },
    { emoji: '🤯', name: 'exploding head' },
    { emoji: '🤠', name: 'cowboy hat face' },
    { emoji: '🥳', name: 'partying face' },
    { emoji: '😎', name: 'smiling face with sunglasses' },
    { emoji: '🤓', name: 'nerd face' },
    { emoji: '🧐', name: 'face with monocle' },
    { emoji: '😕', name: 'confused face' },
    { emoji: '😟', name: 'worried face' },
    { emoji: '🙁', name: 'slightly frowning face' },
    { emoji: '😮', name: 'face with open mouth' },
    { emoji: '😯', name: 'hushed face' },
    { emoji: '😲', name: 'astonished face' },
    { emoji: '😳', name: 'flushed face' },
    { emoji: '🥺', name: 'pleading face' },
    { emoji: '😦', name: 'frowning face with open mouth' },
    { emoji: '😧', name: 'anguished face' },
    { emoji: '😨', name: 'fearful face' },
    { emoji: '😰', name: 'anxious face with sweat' },
    { emoji: '😥', name: 'sad but relieved face' },
    { emoji: '😢', name: 'crying face' },
    { emoji: '😭', name: 'loudly crying face' },
    { emoji: '😱', name: 'face screaming in fear' },
    { emoji: '😖', name: 'confounded face' },
    { emoji: '😣', name: 'persevering face' },
    { emoji: '😞', name: 'disappointed face' },
    { emoji: '😓', name: 'downcast face with sweat' },
    { emoji: '😩', name: 'weary face' },
    { emoji: '😫', name: 'tired face' },
    { emoji: '🥱', name: 'yawning face' },
    { emoji: '😤', name: 'face with steam from nose' },
    { emoji: '😡', name: 'pouting face' },
    { emoji: '🤬', name: 'face with symbols on mouth' },
    { emoji: '💀', name: 'skull' },
    { emoji: '💩', name: 'pile of poo' },
    { emoji: '🤡', name: 'clown face' },
    { emoji: '👹', name: 'ogre' },
    { emoji: '👺', name: 'goblin' },
    { emoji: '👻', name: 'ghost' },
    { emoji: '👽', name: 'alien' },
    { emoji: '🤖', name: 'robot' },
    { emoji: '😺', name: 'grinning cat' },
    { emoji: '😸', name: 'grinning cat with smiling eyes' },
    { emoji: '😹', name: 'cat with tears of joy' },
    { emoji: '😻', name: 'smiling cat with heart-eyes' },
    { emoji: '😼', name: 'cat with wry smile' },
    { emoji: '😽', name: 'kissing cat' },
    { emoji: '🙀', name: 'weary cat' },
    { emoji: '😿', name: 'crying cat' },
    { emoji: '😾', name: 'pouting cat' },
    { emoji: '🙈', name: 'see-no-evil monkey' },
    { emoji: '🙉', name: 'hear-no-evil monkey' },
    { emoji: '🙊', name: 'speak-no-evil monkey' }
  ],
  '手势': [
    { emoji: '💋', name: 'kiss mark' },
    { emoji: '💌', name: 'love letter' },
    { emoji: '💘', name: 'heart with arrow' },
    { emoji: '💝', name: 'heart with ribbon' },
    { emoji: '💖', name: 'sparkling heart' },
    { emoji: '💗', name: 'growing heart' },
    { emoji: '💓', name: 'beating heart' },
    { emoji: '💞', name: 'revolving hearts' },
    { emoji: '💕', name: 'two hearts' },
    { emoji: '💟', name: 'heart decoration' },
    { emoji: '💔', name: 'broken heart' },
    { emoji: '❤️', name: 'red heart' },
    { emoji: '🧡', name: 'orange heart' },
    { emoji: '💛', name: 'yellow heart' },
    { emoji: '💚', name: 'green heart' },
    { emoji: '💙', name: 'blue heart' },
    { emoji: '💜', name: 'purple heart' },
    { emoji: '🤎', name: 'brown heart' },
    { emoji: '🖤', name: 'black heart' },
    { emoji: '🤍', name: 'white heart' },
    { emoji: '💯', name: 'hundred points' },
    { emoji: '💢', name: 'anger symbol' },
    { emoji: '💥', name: 'collision' },
    { emoji: '💫', name: 'dizzy' },
    { emoji: '💦', name: 'sweat droplets' },
    { emoji: '💨', name: 'dashing away' },
    { emoji: '💬', name: 'speech balloon' },
    { emoji: '👁️‍🗨️', name: 'eye in speech bubble' },
    { emoji: '🗨️', name: 'left speech bubble' },
    { emoji: '🗯️', name: 'right anger bubble' },
    { emoji: '💭', name: 'thought balloon' },
    { emoji: '💤', name: 'zzz' },
    { emoji: '👋', name: 'waving hand' },
    { emoji: '🤚', name: 'raised back of hand' },
    { emoji: '🖐️', name: 'hand with fingers splayed' },
    { emoji: '✋', name: 'raised hand' },
    { emoji: '🖖', name: 'vulcan salute' },
    { emoji: '👌', name: 'OK hand' },
    { emoji: '🤌', name: 'pinched fingers' },
    { emoji: '🤏', name: 'pinching hand' },
    { emoji: '✌️', name: 'victory hand' },
    { emoji: '🤞', name: 'crossed fingers' },
    { emoji: '🤟', name: 'love-you gesture' },
    { emoji: '🤘', name: 'sign of the horns' },
    { emoji: '🤙', name: 'call me hand' },
    { emoji: '👈', name: 'backhand index pointing left' },
    { emoji: '👉', name: 'backhand index pointing right' },
    { emoji: '👆', name: 'backhand index pointing up' },
    { emoji: '🖕', name: 'middle finger' },
    { emoji: '👇', name: 'backhand index pointing down' },
    { emoji: '☝️', name: 'index pointing up' },
    { emoji: '👍', name: 'thumbs up' },
    { emoji: '👎', name: 'thumbs down' },
    { emoji: '✊', name: 'raised fist' },
    { emoji: '👊', name: 'oncoming fist' },
    { emoji: '🤛', name: 'left-facing fist' },
    { emoji: '🤜', name: 'right-facing fist' },
    { emoji: '👏', name: 'clapping hands' },
    { emoji: '🙌', name: 'raising hands' },
    { emoji: '👐', name: 'open hands' },
    { emoji: '🤲', name: 'palms up together' },
    { emoji: '🤝', name: 'handshake' },
    { emoji: '🙏', name: 'folded hands' },
    { emoji: '✍️', name: 'writing hand' },
    { emoji: '💅', name: 'nail polish' },
    { emoji: '🤳', name: 'selfie' },
    { emoji: '💪', name: 'flexed biceps' },
    { emoji: '🦾', name: 'mechanical arm' },
    { emoji: '🦿', name: 'mechanical leg' },
    { emoji: '🦵', name: 'leg' },
    { emoji: '🦶', name: 'foot' },
    { emoji: '👂', name: 'ear' },
    { emoji: '🦻', name: 'ear with hearing aid' },
    { emoji: '👃', name: 'nose' },
    { emoji: '🧠', name: 'brain' },
    { emoji: '🦷', name: 'tooth' },
    { emoji: '🦴', name: 'bone' },
    { emoji: '👀', name: 'eyes' },
    { emoji: '👁️', name: 'eye' },
    { emoji: '👅', name: 'tongue' },
    { emoji: '👄', name: 'mouth' },
    { emoji: '🫀', name: 'anatomical heart' },
    { emoji: '🫁', name: 'lungs' }
  ]
};

interface EmojiPickerProps {
  visible: boolean;
  onSelect: (emoji: string) => void;
  onClose: () => void;
}

const EmojiPicker: React.FC<EmojiPickerProps> = ({ visible, onSelect, onClose }) => {
  const [searchText, setSearchText] = useState('');
  const [activeCategory, setActiveCategory] = useState('表情');

  if (!visible) return null;

  const filteredEmojis = searchText.trim() === ''
    ? EMOJI_PICKER_DATA[activeCategory] || []
    : Object.values(EMOJI_PICKER_DATA).flat().filter(
        item => item.name.toLowerCase().includes(searchText.toLowerCase()) || item.emoji.includes(searchText)
      );

  return (
    <div className="emoji-picker bg-white rounded-lg shadow-lg p-4 w-80">
      <Input
        placeholder="搜索表情"
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)}
        prefix={<SearchOutlined />}
        size="small"
        className="mb-4"
      />
      <Tabs activeKey={activeCategory} onChange={setActiveCategory} size="small">
        {Object.keys(EMOJI_PICKER_DATA).map(category => (
          <Tabs.TabPane tab={category} key={category}>
            <div className="emoji-grid grid grid-cols-8 gap-1 max-h-60 overflow-y-auto">
              {filteredEmojis.map(({ emoji, name }) => (
                <Tooltip key={name} title={name}>
                  <span 
                    className="emoji-item text-2xl cursor-pointer hover:bg-gray-100 rounded p-1 block text-center"
                    onClick={() => onSelect(emoji)}
                  >
                    {emoji}
                  </span>
                </Tooltip>
              ))}
            </div>
          </Tabs.TabPane>
        ))}
      </Tabs>
    </div>
  );
};

export default EmojiPicker;
