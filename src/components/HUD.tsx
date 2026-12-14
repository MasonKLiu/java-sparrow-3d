import { useState } from 'react';
import { useBirdStore } from '../store/useBirdStore';
import { buildShareUrl, type BirdMorph } from '../utils/shareCage';

const MORPH_OPTIONS: Array<{ value: BirdMorph; label: string; dot: string }> = [
  { value: 'white', label: '白文鳥', dot: '#faf8f5' },
  { value: 'sakura', label: '櫻文鳥', dot: '#6e737d' },
  { value: 'silver', label: '銀文鳥', dot: '#c8d0db' },
];

const BEHAVIOR_LABELS = {
  Idle: '發呆歪頭',
  Hop: '蹦蹦跳跳',
  Peck: '低頭啄小米',
  Mochi: '文鳥麻糬模式',
} as const;

const PROP_LABELS: Record<string, string> = {
  perch: '棲木',
  swing: '鞦韆',
  bath: '水浴盆',
};

export function HUD() {
  const birdName = useBirdStore((s) => s.birdName);
  const morph = useBirdStore((s) => s.morph);
  const behavior = useBirdStore((s) => s.behavior);
  const intimacy = useBirdStore((s) => s.intimacy);
  const hunger = useBirdStore((s) => s.hunger);
  const props = useBirdStore((s) => s.props);
  const modelMode = useBirdStore((s) => s.modelMode);
  const quality = useBirdStore((s) => s.quality);
  const loadedFromShareUrl = useBirdStore((s) => s.loadedFromShareUrl);

  const setBirdName = useBirdStore((s) => s.setBirdName);
  const setMorph = useBirdStore((s) => s.setMorph);
  const setBehavior = useBirdStore((s) => s.setBehavior);
  const petBird = useBirdStore((s) => s.petBird);
  const setIsPetting = useBirdStore((s) => s.setIsPetting);
  const addMillet = useBirdStore((s) => s.addMillet);
  const toggleProp = useBirdStore((s) => s.toggleProp);
  const setQuality = useBirdStore((s) => s.setQuality);

  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(birdName);
  const [toast, setToast] = useState<string | null>(
    loadedFromShareUrl ? '已從分享連結載入鳥籠配置' : null
  );

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  const handleScatterMillet = () => {
    const angle = Math.random() * Math.PI * 2;
    const radius = 0.2 + Math.random() * 0.65;
    addMillet([Math.cos(angle) * radius, 0.014, Math.sin(angle) * radius]);
    showToast('已撒下小米，點擊地面也可指定位置！');
  };

  const handlePetButton = () => {
    petBird();
    window.setTimeout(() => setIsPetting(false), 1800);
    showToast(`${birdName} 舒服地瞇起眼睛變成麻糬了`);
  };

  const handleShare = async () => {
    const shareUrl = buildShareUrl({ birdName, morph, props });
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('已複製鳥籠分享網址！');
    } catch {
      window.prompt('複製以下分享網址：', shareUrl);
    }
  };

  const commitName = () => {
    setBirdName(draftName);
    setEditingName(false);
  };

  return (
    <div className="hud-overlay">
      {/* Top Status Card */}
      <header className="hud-card hud-top">
        <div className="hud-title-row">
          {editingName ? (
            <input
              className="name-input"
              value={draftName}
              maxLength={20}
              autoFocus
              onChange={(e) => setDraftName(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitName();
              }}
            />
          ) : (
            <button
              type="button"
              className="name-btn"
              title="點擊修改文鳥名字"
              onClick={() => {
                setDraftName(birdName);
                setEditingName(true);
              }}
            >
              {birdName}
            </button>
          )}
          <span className="badge badge-state">{BEHAVIOR_LABELS[behavior]}</span>
          <span
            className={`badge ${modelMode === 'glb' ? 'badge-glb' : 'badge-whitebox'}`}
          >
            {modelMode === 'glb' ? '寫實 GLB' : '白模預覽'}
          </span>
        </div>

        <div className="meters">
          <div className="meter">
            <span>親密度 {intimacy}%</span>
            <div className="meter-track">
              <div
                className="meter-fill meter-intimacy"
                style={{ width: `${intimacy}%` }}
              />
            </div>
          </div>
          <div className="meter">
            <span>飽足感 {hunger}%</span>
            <div className="meter-track">
              <div
                className="meter-fill meter-hunger"
                style={{ width: `${hunger}%` }}
              />
            </div>
          </div>
        </div>

        <p className="hint-text">
          提示：點擊地面撒小米餵食、點擊文鳥摸頭搓麻糬、拖曳旋轉視角
        </p>
      </header>

      {/* Toast Notification */}
      {toast && <div className="hud-toast">{toast}</div>}

      {/* Bottom Controls */}
      <footer className="hud-card hud-bottom">
        <div className="control-group">
          <span className="group-label">花色</span>
          {MORPH_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`chip ${morph === opt.value ? 'chip-active' : ''}`}
              onClick={() => setMorph(opt.value)}
            >
              <span className="swatch" style={{ backgroundColor: opt.dot }} />
              {opt.label}
            </button>
          ))}
        </div>

        <div className="control-group">
          <span className="group-label">互動</span>
          <button type="button" className="btn-action" onClick={handleScatterMillet}>
            撒小米
          </button>
          <button type="button" className="btn-action" onClick={handlePetButton}>
            摸頭
          </button>
          <button
            type="button"
            className={`btn-action ${behavior === 'Mochi' ? 'btn-active' : ''}`}
            onClick={() => setBehavior(behavior === 'Mochi' ? 'Idle' : 'Mochi')}
          >
            變麻糬
          </button>
        </div>

        <div className="control-group">
          <span className="group-label">道具</span>
          {props.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`chip ${p.enabled ? 'chip-active' : ''}`}
              onClick={() => toggleProp(p.id)}
            >
              {PROP_LABELS[p.type] ?? p.type}
            </button>
          ))}
        </div>

        <div className="control-group">
          <button
            type="button"
            className="chip"
            onClick={() => setQuality(quality === 'balanced' ? 'high' : 'balanced')}
          >
            畫質：{quality === 'balanced' ? '流暢' : '精緻'}
          </button>
          <button type="button" className="btn-primary" onClick={handleShare}>
            複製分享連結
          </button>
        </div>
      </footer>
    </div>
  );
}
