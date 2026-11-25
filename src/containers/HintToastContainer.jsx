import { useSelector } from 'react-redux';
import HintToast from '../components/HintToast/HintToast';

export default function HintToastContainer() {
  const hint = useSelector(state => state.ui.hint);
  return <HintToast message={hint.message} id={hint.id} />;
}
