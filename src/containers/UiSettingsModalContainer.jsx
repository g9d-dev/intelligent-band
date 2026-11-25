import { useDispatch, useSelector } from 'react-redux';
import UiSettingsModal from '../components/UiSettingsModal/UiSettingsModal';
import { uiActions } from '../reducers';

export default function UiSettingsModalContainer({ onHint }) {
  const dispatch = useDispatch();
  const ui = useSelector(state => state.ui);

  return (
    <UiSettingsModal
      open={ui.settingsOpen}
      iconLibrary={ui.iconLibrary}
      previewNotes={ui.previewNotes}
      segmentOpacity={ui.segmentOpacity}
      ghostNoteOpacity={ui.ghostNoteOpacity}
      overlapMode={ui.overlapMode}
      onClose={() => dispatch(uiActions.closeSettings())}
      onPreferenceChange={(key, value) => {
        dispatch(uiActions.setPreference({ key, value }));
        const names = {
          overlapMode: { both: '高亮 + 混合', blend: '透明混合', hatch: '斜纹标注', off: '关闭' },
        };
        if (names[key]) onHint?.(`旋律段重叠时：${names[key][value] || value}`);
      }}
      onIconLibraryChange={value => {
        dispatch(uiActions.setIconLibrary(value));
        onHint?.('已切换表情包库');
      }}
    />
  );
}
