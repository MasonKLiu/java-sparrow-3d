import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Droplets,
  Eye,
  EyeOff,
  Feather,
  Hand,
  Heart,
  Moon,
  Move,
  Music2,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Sunset,
  Utensils,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  useBirdStore,
  type AmbiencePreset,
} from '../store/useBirdStore';
import { buildShareUrl, type BirdMorph } from '../utils/shareCage';
import { sparrowAudio } from '../utils/sparrowAudio';

const SPRING_FLUID = { type: 'spring' as const, bounce: 0, duration: 0.36 };

const MORPH_OPTIONS: Array<{
  value: BirdMorph;
  label: string;
  sub: string;
  swatch: string;
}> = [
  {
    value: 'white',
    label: '白文鳥',
    sub: '純白雪羽',
    swatch: 'linear-gradient(135deg, #ffffff 0%, #ede7de 100%)',
  },
  {
    value: 'sakura',
    label: '櫻文鳥',
    sub: '黑冠白頰',
    swatch: 'linear-gradient(135deg, #27282e 0%, #99a0ad 55%, #dfbcc0 100%)',
  },
  {
    value: 'silver',
    label: '銀文鳥',
    sub: '霧銀淡羽',
    swatch: 'linear-gradient(135deg, #8b94a3 0%, #d4dbe4 60%, #f5f3f5 100%)',
  },
];

const AMBIENCE_OPTIONS: Array<{
  value: AmbiencePreset;
  label: string;
  icon: typeof Sun;
}> = [
  { value: 'day', label: '清晨', icon: Sun },
  { value: 'sunset', label: '黃昏', icon: Sunset },
  { value: 'night', label: '深夜', icon: Moon },
];

const BEHAVIOR_LABELS = {
  Idle: '發呆歪頭中',
  Hop: '輕快跳躍中',
  Peck: '低頭啄小米',
  Mochi: '文鳥麻糬中',
} as const;

const PROP_LABELS: Record<string, string> = {
  perch: '蘋果木棲木',
  swing: '手作木鞦韆',
  bath: '釉面陶水浴盆',
};

type ActivePanel = 'morph' | 'sanctuary' | null;

interface FloatingEmote {
  id: number;
  kind: 'heart' | 'note';
  xOffset: number;
}

export function HUD() {
  const birdName = useBirdStore((s) => s.birdName);
  const morph = useBirdStore((s) => s.morph);
  const behavior = useBirdStore((s) => s.behavior);
  const intimacy = useBirdStore((s) => s.intimacy);
  const hunger = useBirdStore((s) => s.hunger);
  const props = useBirdStore((s) => s.props);
  const modelMode = useBirdStore((s) => s.modelMode);
  const quality = useBirdStore((s) => s.quality);
  const soundEnabled = useBirdStore((s) => s.soundEnabled);
  const editMode = useBirdStore((s) => s.editMode);
  const zenMode = useBirdStore((s) => s.zenMode);
  const isBathing = useBirdStore((s) => s.isBathing);
  const ambience = useBirdStore((s) => s.ambience);
  const showCageBars = useBirdStore((s) => s.showCageBars);
  const loadedFromShareUrl = useBirdStore((s) => s.loadedFromShareUrl);

  const setBirdName = useBirdStore((s) => s.setBirdName);
  const setMorph = useBirdStore((s) => s.setMorph);
  const setBehavior = useBirdStore((s) => s.setBehavior);
  const petBird = useBirdStore((s) => s.petBird);
  const setIsPetting = useBirdStore((s) => s.setIsPetting);
  const triggerBath = useBirdStore((s) => s.triggerBath);
  const addMillet = useBirdStore((s) => s.addMillet);
  const toggleProp = useBirdStore((s) => s.toggleProp);
  const resetProps = useBirdStore((s) => s.resetProps);
  const setEditMode = useBirdStore((s) => s.setEditMode);
  const setZenMode = useBirdStore((s) => s.setZenMode);
  const setSoundEnabled = useBirdStore((s) => s.setSoundEnabled);
  const setAmbience = useBirdStore((s) => s.setAmbience);
  const setShowCageBars = useBirdStore((s) => s.setShowCageBars);
  const setQuality = useBirdStore((s) => s.setQuality);

  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(birdName);
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [emotes, setEmotes] = useState<FloatingEmote[]>([]);

  useEffect(() => {
    if (loadedFromShareUrl) {
      toast.success('已從分享連結還原專屬鳥籠配置');
    }
  }, [loadedFromShareUrl]);

  const spawnEmote = (kind: 'heart' | 'note') => {
    const id = Date.now() + Math.random();
    const xOffset = (Math.random() - 0.5) * 64;
    setEmotes((prev) => [...prev.slice(-5), { id, kind, xOffset }]);
    window.setTimeout(() => {
      setEmotes((prev) => prev.filter((e) => e.id !== id));
    }, 1150);
  };

  const handleScatterMillet = () => {
    const angle = Math.random() * Math.PI * 2;
    const radius = 0.22 + Math.random() * 0.62;
    addMillet([Math.cos(angle) * radius, 0.014, Math.sin(angle) * radius]);
    sparrowAudio.playChirp();
    toast('已撒下小米', { description: '直接點擊鳥籠地面也能指定餵食位置' });
  };

  const handlePetButton = () => {
    petBird();
    spawnEmote('heart');
    window.setTimeout(() => setIsPetting(false), 1800);
    toast(`${birdName} 舒服地瞇起眼睛變成麻糬了`);
  };

  const handleChirp = () => {
    if (!soundEnabled) setSoundEnabled(true);
    sparrowAudio.playChirp();
    spawnEmote('note');
    toast(`${birdName}：啾！啾！`);
  };

  const handleBath = () => {
    triggerBath();
    toast(`${birdName} 正在陶盆裡開心拍水花`);
  };

  const handleShare = async () => {
    const shareUrl = buildShareUrl({ birdName, morph, props });
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('已複製鳥籠分享網址', {
        description: '開啟連結即可 100% 還原花色與道具位置',
      });
    } catch {
      window.prompt('複製以下分享網址：', shareUrl);
    }
  };

  const commitName = () => {
    setBirdName(draftName);
    setEditingName(false);
  };

  const togglePanel = (panel: ActivePanel) => {
    setActivePanel((prev) => (prev === panel ? null : panel));
  };

  return (
    <div className="hud-shell" data-theme={ambience}>
      {/* Floating micro-delight emotes */}
      <div className="emote-layer" aria-hidden="true">
        <AnimatePresence>
          {emotes.map((e) => (
            <motion.span
              key={e.id}
              className={`emote-float ${e.kind === 'heart' ? 'emote-heart' : 'emote-note'}`}
              initial={{ opacity: 0, y: 12, x: e.xOffset, scale: 0.85 }}
              animate={{ opacity: 1, y: -56, x: e.xOffset, scale: 1.05 }}
              exit={{ opacity: 0, y: -88, scale: 0.92 }}
              transition={{ duration: 0.95, ease: [0.23, 1, 0.32, 1] }}
            >
              {e.kind === 'heart' ? (
                <Heart size={20} fill="currentColor" strokeWidth={1.6} />
              ) : (
                <Music2 size={20} strokeWidth={1.8} />
              )}
            </motion.span>
          ))}
        </AnimatePresence>
      </div>

      {/* Top Row: Left Bird Sanctuary Capsule + Right Ambient Utility Bar */}
      <div className="hud-top-bar">
        <AnimatePresence>
          {!zenMode && (
            <motion.header
              key="bird-capsule"
              className="glass-surface bird-capsule"
              initial={{ opacity: 0, y: -10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.96 }}
              transition={SPRING_FLUID}
            >
              <div className="bird-capsule-head">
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
                    className="bird-name-btn"
                    title="點擊修改名字"
                    onClick={() => {
                      setDraftName(birdName);
                      setEditingName(true);
                    }}
                  >
                    {birdName}
                  </button>
                )}

                <span className="mood-pill">
                  <span className="mood-dot" />
                  {BEHAVIOR_LABELS[behavior]}
                </span>

                <span
                  className={`mode-tag ${modelMode === 'glb' ? 'mode-glb' : 'mode-wb'}`}
                >
                  {modelMode === 'glb' ? '3D 骨架' : '白模'}
                </span>
              </div>

              <div className="vital-row">
                <div className="vital-item" title="親密度">
                  <Heart size={12} className="vital-icon vital-heart" />
                  <div className="vital-track">
                    <motion.div
                      className="vital-fill vital-fill-heart"
                      animate={{ width: `${intimacy}%` }}
                      transition={SPRING_FLUID}
                    />
                  </div>
                  <span className="vital-num">{intimacy}%</span>
                </div>

                <div className="vital-item" title="飽足感">
                  <Utensils size={12} className="vital-icon vital-hunger" />
                  <div className="vital-track">
                    <motion.div
                      className="vital-fill vital-fill-hunger"
                      animate={{ width: `${hunger}%` }}
                      transition={SPRING_FLUID}
                    />
                  </div>
                  <span className="vital-num">{hunger}%</span>
                </div>
              </div>
            </motion.header>
          )}
        </AnimatePresence>

        {/* Top-Right Ambient + Zen + Share Capsule */}
        <div className="hud-top-right">
          <AnimatePresence>
            {!zenMode && (
              <motion.div
                key="ambient-controls"
                className="glass-surface utility-capsule"
                initial={{ opacity: 0, y: -10, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.96 }}
                transition={SPRING_FLUID}
              >
                <div className="segmented-ambience" role="group" aria-label="光影氛圍">
                  {AMBIENCE_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = ambience === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        className={`seg-btn ${active ? 'seg-btn-active' : ''}`}
                        title={opt.label}
                        onClick={() => setAmbience(opt.value)}
                      >
                        {active && (
                          <motion.span
                            layoutId="ambience-pill"
                            className="seg-pill-bg"
                            transition={SPRING_FLUID}
                          />
                        )}
                        <span className="seg-btn-inner">
                          <Icon size={14} strokeWidth={1.85} />
                        </span>
                      </button>
                    );
                  })}
                </div>

                <span className="capsule-divider" />

                <button
                  type="button"
                  className="icon-btn"
                  title={soundEnabled ? '關閉音效' : '開啟音效'}
                  onClick={() => setSoundEnabled(!soundEnabled)}
                >
                  {soundEnabled ? (
                    <Volume2 size={15} strokeWidth={1.85} />
                  ) : (
                    <VolumeX size={15} strokeWidth={1.85} />
                  )}
                </button>

                <button
                  type="button"
                  className="icon-btn"
                  title="複製分享連結"
                  onClick={handleShare}
                >
                  <Share2 size={15} strokeWidth={1.85} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Zen Mode Toggle — always reachable */}
          <button
            type="button"
            className={`glass-surface zen-toggle-btn ${zenMode ? 'zen-active' : ''}`}
            title={zenMode ? '顯示操作介面' : '純淨觀賞模式'}
            onClick={() => {
              setActivePanel(null);
              setZenMode(!zenMode);
            }}
          >
            {zenMode ? (
              <>
                <Eye size={15} strokeWidth={1.85} />
                <span>顯示介面</span>
              </>
            ) : (
              <EyeOff size={15} strokeWidth={1.85} />
            )}
          </button>
        </div>
      </div>

      {/* Center-Top Edit Mode Floating Bar */}
      <AnimatePresence>
        {editMode && !zenMode && (
          <motion.div
            key="edit-bar"
            className="glass-surface edit-floating-bar"
            initial={{ opacity: 0, y: -12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.95 }}
            transition={SPRING_FLUID}
          >
            <Move size={14} strokeWidth={1.9} />
            <span>拖曳鳥籠中的棲木、鞦韆或陶盆調整位置</span>
            <button
              type="button"
              className="mini-btn"
              onClick={() => {
                resetProps();
                toast('已恢復預設道具佈置');
              }}
            >
              <RotateCcw size={13} />
              重設
            </button>
            <button
              type="button"
              className="mini-btn mini-btn-accent"
              onClick={() => setEditMode(false)}
            >
              <Check size={13} />
              完成
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Floating Aquarium Dock + Expandable Drawers */}
      <AnimatePresence>
        {!zenMode && (
          <motion.div
            key="bottom-dock-wrap"
            className="dock-container"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={SPRING_FLUID}
          >
            {/* Expandable Popover Drawer */}
            <AnimatePresence mode="wait">
              {activePanel === 'morph' && (
                <motion.div
                  key="panel-morph"
                  className="glass-surface dock-popover"
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.95 }}
                  transition={SPRING_FLUID}
                >
                  <div className="popover-header">
                    <span>切換文鳥花色</span>
                    <span className="popover-sub">之後可直接替換真實照片貼圖</span>
                  </div>
                  <div className="morph-grid">
                    {MORPH_OPTIONS.map((opt) => {
                      const active = morph === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          className={`morph-card ${active ? 'morph-card-active' : ''}`}
                          onClick={() => {
                            setMorph(opt.value);
                            toast(`已切換為${opt.label}`);
                          }}
                        >
                          <span
                            className="morph-orb"
                            style={{ background: opt.swatch }}
                          />
                          <div className="morph-meta">
                            <strong>{opt.label}</strong>
                            <span>{opt.sub}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {activePanel === 'sanctuary' && (
                <motion.div
                  key="panel-sanctuary"
                  className="glass-surface dock-popover"
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.95 }}
                  transition={SPRING_FLUID}
                >
                  <div className="popover-header">
                    <span>鳥籠空間與道具</span>
                    <button
                      type="button"
                      className={`mini-btn ${editMode ? 'mini-btn-accent' : ''}`}
                      onClick={() => {
                        setEditMode(!editMode);
                        setActivePanel(null);
                      }}
                    >
                      <Move size={13} />
                      {editMode ? '結束拖曳' : '拖曳擺設'}
                    </button>
                  </div>

                  <div className="prop-toggle-list">
                    {props.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className={`toggle-pill ${p.enabled ? 'toggle-pill-on' : ''}`}
                        onClick={() => toggleProp(p.id)}
                      >
                        <span>{PROP_LABELS[p.type] ?? p.type}</span>
                        <span className="toggle-dot" />
                      </button>
                    ))}
                    <button
                      type="button"
                      className={`toggle-pill ${showCageBars ? 'toggle-pill-on' : ''}`}
                      onClick={() => setShowCageBars(!showCageBars)}
                    >
                      <span>黃銅鳥籠框</span>
                      <span className="toggle-dot" />
                    </button>
                    <button
                      type="button"
                      className={`toggle-pill ${quality === 'high' ? 'toggle-pill-on' : ''}`}
                      onClick={() =>
                        setQuality(quality === 'balanced' ? 'high' : 'balanced')
                      }
                    >
                      <span>{quality === 'high' ? '精緻光影' : '流暢模式'}</span>
                      <span className="toggle-dot" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Primary Floating Dock */}
            <nav className="glass-surface aquarium-dock" aria-label="互動操作列">
              <button
                type="button"
                className="dock-btn"
                onClick={handleScatterMillet}
              >
                <Sparkles size={17} strokeWidth={1.8} />
                <span>撒小米</span>
              </button>

              <button type="button" className="dock-btn" onClick={handlePetButton}>
                <Hand size={17} strokeWidth={1.8} />
                <span>摸頭</span>
              </button>

              <button
                type="button"
                className={`dock-btn ${behavior === 'Mochi' ? 'dock-btn-active' : ''}`}
                onClick={() =>
                  setBehavior(behavior === 'Mochi' ? 'Idle' : 'Mochi')
                }
              >
                <Heart size={17} strokeWidth={1.8} />
                <span>麻糬</span>
              </button>

              <button
                type="button"
                className={`dock-btn ${isBathing ? 'dock-btn-active' : ''}`}
                onClick={handleBath}
              >
                <Droplets size={17} strokeWidth={1.8} />
                <span>水浴</span>
              </button>

              <button type="button" className="dock-btn" onClick={handleChirp}>
                <Music2 size={17} strokeWidth={1.8} />
                <span>啾啾</span>
              </button>

              <span className="dock-divider" />

              <button
                type="button"
                className={`dock-btn ${activePanel === 'morph' ? 'dock-btn-active' : ''}`}
                onClick={() => togglePanel('morph')}
              >
                <Feather size={17} strokeWidth={1.8} />
                <span>花色</span>
              </button>

              <button
                type="button"
                className={`dock-btn ${activePanel === 'sanctuary' || editMode ? 'dock-btn-active' : ''}`}
                onClick={() => togglePanel('sanctuary')}
              >
                <SlidersHorizontal size={17} strokeWidth={1.8} />
                <span>佈置</span>
              </button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
