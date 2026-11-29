import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { AlertTriangle, KeyRound, Loader2 } from 'lucide-react';
import { PanelTitle } from './LoginScreen';

type Props = { userId: string; email: string | null; onDone: (username: string) => void; onSkip: () => void };

export default function AccountSetupScreen({ userId, email, onDone, onSkip }: Props) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    const id = username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(id)) return setError('아이디는 영문 소문자·숫자·밑줄로 3~20자여야 해요.');
    if (password.length < 6) return setError('비밀번호는 6자 이상이어야 해요.');
    if (password !== confirm) return setError('비밀번호가 서로 달라요.');
    setLoading(true);
    const { error: pe } = await supabase.from('profiles').insert({ id: userId, username: id });
    if (pe) {
      setLoading(false);
      return setError(pe.code === '23505' ? '이미 사용 중인 아이디예요.' : '아이디 저장에 실패했어요.');
    }
    const { error: ue } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (ue) {
      await supabase.from('profiles').delete().eq('id', userId);
      return setError('비밀번호 설정에 실패했어요. 다른 비밀번호로 시도해 주세요.');
    }
    onDone(id);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10">
      <form
        className="w-full max-w-md pixel-box p-6 md:p-8 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <PanelTitle icon={<KeyRound className="w-5 h-5" />} text="계정 만들기" />
        <p className="font-kr text-sm text-[#a0a0a0]">
          Google 연동 완료{email ? ` (${email})` : ''}. 다음부터 아이디와 비밀번호로도 로그인할 수 있게 만들어 주세요.
        </p>
        {[
          ['아이디', username, setUsername, 'text', 'username'],
          ['비밀번호', password, setPassword, 'password', 'new-password'],
          ['비밀번호 확인', confirm, setConfirm, 'password', 'new-password'],
        ].map(([label, v, set, type, ac]) => (
          <label key={label as string} className="block">
            <span className="text-xs font-kr text-[#a0a0a0]">{label as string}</span>
            <input
              type={type as string}
              value={v as string}
              autoComplete={ac as string}
              onChange={(e) => (set as (s: string) => void)(e.target.value)}
              className="pixel-input w-full px-3 py-2.5 mt-1 font-kr text-sm"
            />
          </label>
        ))}
        <button type="submit" disabled={loading} className="pixel-btn-primary w-full py-3 text-sm flex items-center justify-center">
          {loading ? <Loader2 className="w-4 h-4 animate-pixel-blink" /> : '계정 만들기'}
        </button>
        <button type="button" onClick={onSkip} className="w-full text-xs text-[#909090] hover:text-[#c0c0c0] font-kr py-1">
          나중에 할게요
        </button>
        {error && (
          <div className="border-2 border-[#ff4757] bg-[#ff4757]/10 text-[#ff8a93] px-3 py-2 text-sm font-kr flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </form>
    </div>
  );
}
