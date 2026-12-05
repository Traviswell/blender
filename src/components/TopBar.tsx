import React, { useState } from 'react';
import { Box, Camera, Circle, Disc, Download, Eye, Layers, Printer, Sparkles } from 'lucide-react';
import { CameraPreset, ShadingMode } from '../types/scene';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  shadingMode: ShadingMode;
  onChangeShading: (mode: ShadingMode) => void;
  onCameraPreset: (preset: CameraPreset | 'frame') => void;
  onExportPNG: () => void;
  onExportGLB: () => void;
  onExportOBJ: () => void;
  onExportSTL: () => void;
}

const SHADING_ITEMS: Array<{ id: ShadingMode; label: string; icon: React.ReactNode }> = [
  { id: 'wireframe', label: 'Wire', icon: <Box className="h-3.5 w-3.5" /> },
  { id: 'solid', label: 'Solid', icon: <Circle className="h-3.5 w-3.5" /> },
  { id: 'matcap', label: 'MatCap', icon: <Disc className="h-3.5 w-3.5" /> },
  { id: 'material', label: 'Lookdev', icon: <Layers className="h-3.5 w-3.5" /> },
  { id: 'rendered', label: 'Render', icon: <Sparkles className="h-3.5 w-3.5" /> },
];

export const TopBar: React.FC<TopBarProps> = ({
  shadingMode,
  onChangeShading,
  onCameraPreset,
  onExportPNG,
  onExportGLB,
  onExportOBJ,
  onExportSTL,
}) => {
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  return (
    <header className="relative z-30 flex h-12 w-full items-center justify-between gap-3 border-b border-zinc-800 bg-[#18181b] px-3 sm:px-5">
      {/* Zone 1: Brand Wordmark */}
      <span className="text-sm sm:text-base font-bold tracking-tight text-zinc-100 whitespace-nowrap shrink-0">
        Blender Web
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
              className={`flex min-h-[36px] min-w-[36px] items-center justify-center gap-1.5 rounded-lg px-2 sm:px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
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

      {/* Zone 3: Camera Frame, Android PWA Install & Export */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onCameraPreset('frame')}
          aria-label="Frame selected object"
          title="Frame Selected (F)"
          className="hidden sm:flex min-h-[38px] items-center gap-1.5 rounded-xl bg-zinc-800 px-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Eye className="h-3.5 w-3.5 text-zinc-400" />
          <span>Frame</span>
        </button>

        <PWAInstallButton />

        <div className="relative">
          <button
            type="button"
            onClick={() => setExportMenuOpen((prev) => !prev)}
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-zinc-100 px-3 text-xs font-semibold text-zinc-950 hover:bg-white transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export</span>
          </button>

          {exportMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setExportMenuOpen(false)}
              />
              <div className="absolute right-0 top-11 z-50 w-52 rounded-2xl border border-zinc-800 bg-[#1e1e22] p-1.5 shadow-2xl">
                <button
                  type="button"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExportPNG();
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  <Camera className="h-4 w-4 text-[#e87d0d]" />
                  <span>Render Image (.png)</span>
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
                  <span>Export 3D Scene (.glb)</span>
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
