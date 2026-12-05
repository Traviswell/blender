import React, { useState } from 'react';
import {
  Box,
  Camera,
  Circle,
  Disc,
  Download,
  Eye,
  Film,
  Layers,
  LogIn,
  LogOut,
  Printer,
  Sparkles,
  Square,
  User as UserIcon,
  Video,
} from 'lucide-react';
import { CameraPreset, ShadingMode } from '../types/scene';
import { PWAInstallButton } from './PWAInstallButton';

export interface TopBarUser {
  uid: string;
  displayName: string | null;
  email: string | null;
}

interface TopBarProps {
  shadingMode: ShadingMode;
  isRecording: boolean;
  recordingSeconds: number;
  user: TopBarUser | null;
  authBusy?: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onChangeShading: (mode: ShadingMode) => void;
  onCameraPreset: (preset: CameraPreset | 'frame') => void;
  onCapturePhoto: () => void;
  onToggleVideoRecord: () => void;
  onRecordAnimationVideo: () => void;
  onExportAnimationJSON: () => void;
  onExportPNG: () => void;
  onExportGLB: () => void;
  onExportOBJ: () => void;
  onExportSTL: () => void;
}

const SHADING_ITEMS: Array<{ id: ShadingMode; label: string; icon: React.ReactNode }> = [
  { id: 'wireframe', label: 'Lines', icon: <Box className="h-3.5 w-3.5" /> },
  { id: 'solid', label: 'Clay', icon: <Circle className="h-3.5 w-3.5" /> },
  { id: 'matcap', label: 'Sculpt', icon: <Disc className="h-3.5 w-3.5" /> },
  { id: 'material', label: 'Color', icon: <Layers className="h-3.5 w-3.5" /> },
  { id: 'rendered', label: 'Studio', icon: <Sparkles className="h-3.5 w-3.5" /> },
];

export const TopBar: React.FC<TopBarProps> = ({
  shadingMode,
  isRecording,
  recordingSeconds,
  user,
  authBusy = false,
  onSignIn,
  onSignOut,
  onChangeShading,
  onCameraPreset,
  onCapturePhoto,
  onToggleVideoRecord,
  onRecordAnimationVideo,
  onExportAnimationJSON,
  onExportPNG,
  onExportGLB,
  onExportOBJ,
  onExportSTL,
}) => {
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const shortName =
    user?.displayName?.trim().split(' ')[0] ||
    user?.email?.split('@')[0] ||
    'Account';

  return (
    <header className="relative z-30 flex h-12 w-full items-center justify-between gap-2 border-b border-zinc-800 bg-[#18181b] px-2.5 sm:px-5">
      {/* Zone 1: Brand Wordmark */}
      <span className="text-xs sm:text-base font-bold tracking-tight text-zinc-100 whitespace-nowrap shrink-0">
        Blender<span className="hidden xs:inline sm:inline"> Web</span>
      </span>

      {/* Zone 2: Shading Mode Switcher */}
      <div
        role="group"
        aria-label="Viewport shading mode"
        className="flex items-center gap-0.5 rounded-xl bg-[#222227] p-0.5 border border-zinc-800"
      >
        {SHADING_ITEMS.map((item) => {
          const active = shadingMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeShading(item.id)}
              className={`flex min-h-[34px] min-w-[32px] sm:min-w-[36px] items-center justify-center gap-1.5 rounded-lg px-1.5 sm:px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#e87d0d] text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
              title={`${item.label} Shading (Z)`}
            >
              {item.icon}
              <span className="hidden md:inline">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Zone 3: Quick Photo/Video Capture, Frame, Account, Install & Export */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onCameraPreset('frame')}
          aria-label="Frame selected object"
          title="Frame Selected (F)"
          className="hidden lg:flex min-h-[38px] items-center gap-1.5 rounded-xl bg-zinc-800 px-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Eye className="h-3.5 w-3.5 text-zinc-400" />
          <span>Frame</span>
        </button>

        <button
          type="button"
          onClick={onCapturePhoto}
          aria-label="Save photo snapshot"
          title="Save Photo (.png)"
          className="flex min-h-[38px] min-w-[38px] items-center justify-center gap-1.5 rounded-xl bg-zinc-800 px-2 sm:px-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Camera className="h-3.5 w-3.5 text-[#e87d0d]" />
          <span className="hidden sm:inline">Photo</span>
        </button>

        <button
          type="button"
          onClick={onToggleVideoRecord}
          aria-label={isRecording ? 'Stop video recording' : 'Record viewport video'}
          title={isRecording ? 'Stop Recording' : 'Record Video'}
          className={`flex min-h-[38px] min-w-[38px] items-center justify-center gap-1.5 rounded-xl px-2 sm:px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            isRecording
              ? 'bg-red-600 text-white hover:bg-red-500'
              : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
          }`}
        >
          {isRecording ? (
            <>
              <Square className="h-3 w-3 fill-current" />
              <span className="font-mono-nums">{recordingSeconds.toFixed(0)}s</span>
            </>
          ) : (
            <>
              <Video className="h-3.5 w-3.5 text-rose-400" />
              <span className="hidden sm:inline">Rec</span>
            </>
          )}
        </button>

        {!user ? (
          <button
            type="button"
            disabled={authBusy}
            onClick={onSignIn}
            aria-label="Sign in with Google to save cloud scenes"
            title="Sign in with Google"
            className="flex min-h-[38px] min-w-[38px] items-center justify-center gap-1.5 rounded-xl bg-zinc-800 px-2 sm:px-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <LogIn className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden md:inline">{authBusy ? 'Signing In…' : 'Sign In'}</span>
          </button>
        ) : (
          <div className="relative">
            <button
              type="button"
              onClick={() => setAccountMenuOpen((prev) => !prev)}
              aria-label="Account menu"
              title={user.email ?? shortName}
              className="flex min-h-[38px] min-w-[38px] items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-2 sm:px-2.5 text-xs font-medium text-zinc-100 hover:bg-zinc-700 transition-colors whitespace-nowrap shrink-0"
            >
              <UserIcon className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden md:inline max-w-[90px] truncate">{shortName}</span>
            </button>

            {accountMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setAccountMenuOpen(false)}
                />
                <div className="absolute right-0 top-11 z-50 w-56 rounded-2xl border border-zinc-800 bg-[#1e1e22] p-2 shadow-2xl space-y-1.5">
                  <div className="px-2.5 py-1.5 border-b border-zinc-800">
                    <div className="truncate text-xs font-semibold text-zinc-100">
                      {user.displayName || shortName}
                    </div>
                    {user.email && (
                      <div className="truncate text-[11px] text-zinc-400">{user.email}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      onSignOut();
                    }}
                    className="flex min-h-[42px] w-full items-center gap-2 rounded-xl px-2.5 text-left text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                  >
                    <LogOut className="h-4 w-4 text-zinc-400" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        <PWAInstallButton />

        <div className="relative">
          <button
            type="button"
            onClick={() => setExportMenuOpen((prev) => !prev)}
            className="flex min-h-[38px] min-w-[38px] items-center justify-center gap-1.5 rounded-xl bg-zinc-100 px-2.5 sm:px-3 text-xs font-semibold text-zinc-950 hover:bg-white transition-colors whitespace-nowrap shrink-0"
            aria-label="Export scene, animation, or media"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export</span>
          </button>

          {exportMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setExportMenuOpen(false)}
              />
              <div className="absolute right-0 top-11 z-50 w-60 rounded-2xl border border-zinc-800 bg-[#1e1e22] p-1.5 shadow-2xl">
                <button
                  type="button"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExportPNG();
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  <Camera className="h-4 w-4 text-[#e87d0d]" />
                  <span>Save Photo (.png)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onRecordAnimationVideo();
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  <Video className="h-4 w-4 text-rose-400" />
                  <span>Record Animation Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExportAnimationJSON();
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  <Film className="h-4 w-4 text-amber-400" />
                  <span>Export Animation (.bwa.json)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExportGLB();
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  <Box className="h-4 w-4 text-sky-400" />
                  <span>Export 3D + Anim (.glb)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExportOBJ();
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  <Layers className="h-4 w-4 text-emerald-400" />
                  <span>Export Wavefront (.obj)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExportSTL();
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  <Printer className="h-4 w-4 text-purple-400" />
                  <span>3D Print Mesh (.stl)</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
