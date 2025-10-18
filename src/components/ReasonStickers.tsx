import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal } from 'react-native';
import { ReasonTag } from '../types';

interface ReasonStickersProps {
  visible: boolean;
  category: 'sneaker' | 'perfume';
  onSelect: (reasons: ReasonTag[]) => void;
  onClose: () => void;
}

const SNEAKER_REASONS: ReasonTag[] = [
  'comfort',
  'grip',
  'style',
  'water_resistance',
  'material',
  'price_fairness',
];

const PERFUME_REASONS: ReasonTag[] = [
  'longevity',
  'sillage',
  'office_safe',
  'uniqueness',
  'price_fairness',
];

const ReasonStickers: React.FC<ReasonStickersProps> = ({
  visible,
  category,
  onSelect,
  onClose,
}) => {
  const [selected, setSelected] = React.useState<ReasonTag[]>([]);
  const reasons = category === 'sneaker' ? SNEAKER_REASONS : PERFUME_REASONS;

  const toggleReason = (reason: ReasonTag) => {
    if (selected.includes(reason)) {
      setSelected(selected.filter((r) => r !== reason));
    } else if (selected.length < 2) {
      setSelected([...selected, reason]);
    }
  };

  const handleDone = () => {
    onSelect(selected);
    setSelected([]);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <TouchableOpacity
        style={styles.backdrop}
        activeOpacity={1}
        onPress={handleDone}
      >
        <View style={styles.container}>
          <Text style={styles.title}>Why? (Pick up to 2)</Text>
          <View style={styles.grid}>
            {reasons.map((reason) => (
              <TouchableOpacity
                key={reason}
                style={[
                  styles.sticker,
                  selected.includes(reason) && styles.stickerSelected,
                ]}
                onPress={() => toggleReason(reason)}
              >
                <Text
                  style={[
                    styles.stickerText,
                    selected.includes(reason) && styles.stickerTextSelected,
                  ]}
                >
                  {reason.replace('_', ' ')}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
    width: '85%',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
  },
  sticker: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#f0f0f0',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  stickerSelected: {
    backgroundColor: '#000',
    borderColor: '#4A90E2',
  },
  stickerText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    textTransform: 'capitalize',
  },
  stickerTextSelected: {
    color: '#fff',
  },
});

export default ReasonStickers;
