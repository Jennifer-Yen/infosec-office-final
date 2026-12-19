// 檔案：src/components/SceneHotspots.tsx
import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Hotspot } from '../types/game';
import { cn } from '../utils/cn';

interface SceneHotspotsProps {
  imageSrc: string;              // 乾淨、無違規的背景圖
  hotspots: Hotspot[];
  completedIds: string[];         // 全域已完成的風險 ID 陣列
  onHotspotClick: (id: string) => void;
  debug?: boolean;
  currentHintId: string | null;   // 當前隨機抽中的單一提示 ID
  interactive?: boolean;
  alignArtwork?: boolean;
}

export const SceneHotspots: React.FC<SceneHotspotsProps> = ({
  imageSrc,
  hotspots,
  completedIds,
  onHotspotClick,
  debug = false,
  currentHintId,
  interactive = true,
  alignArtwork = false,
}) => {
  const [zoomed, setZoomed] = useState(false);
  // Place small objects such as the sticky note above the monitor image.
  const layers = alignArtwork
    ? [...hotspots].sort((a, b) => b.width * b.height - a.width * a.height)
    : hotspots;

  return (
    <div>
    <div className="flex flex-wrap items-center gap-3 p-2 text-sm">
      <button type="button" aria-pressed={zoomed} onClick={() => setZoomed(!zoomed)}
        className="min-h-11 rounded-xl bg-indigo-50 px-4 font-bold text-indigo-800">
        {zoomed ? '顯示完整場景' : '放大觀察'}
      </button>
      {zoomed && <span className="w-full text-xs text-slate-600">可左右捲動觀察；風險物件位置不變。</span>}
    </div>
    <div className="overflow-x-auto rounded-2xl" tabIndex={zoomed ? 0 : undefined} aria-label="辦公室場景觀察區">
    <div style={zoomed ? { minWidth: 1100 } : undefined}
      className="relative w-full aspect-video rounded-2xl overflow-hidden shadow-2xl bg-slate-900 border-4 border-slate-800 select-none"
    >
      {/* 1. 乾淨的辦公室背景圖 */}
      <img
        src={imageSrc}
        alt="辦公室場景"
        className="w-full h-full object-cover"
        draggable={false}
        referrerPolicy="no-referrer"
      />

      {/* Overlay for hotspots */}
      <div className="absolute inset-0 pointer-events-none">
        {layers.map((h) => {
          const isCompleted = completedIds.includes(h.id);
          const isThisItemHinted = h.id === currentHintId; 
          
          return (
            <motion.button
              key={h.id}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              whileHover={isCompleted || alignArtwork ? {} : { scale: 1.05 }}
              onClick={() => onHotspotClick(h.id)}
              disabled={isCompleted || !interactive}
              aria-label={h.label || '檢查該區域'}
              className={cn(
                "absolute pointer-events-auto cursor-pointer group flex items-center justify-center transition-all rounded-xl",
                alignArtwork ? "border-0" : "border-2",
                // 徹底封印藍色外框
                "focus-visible:outline-2 focus-visible:outline-white focus-visible:ring-4 focus-visible:ring-indigo-600",
                
                // 提示狀態亮起黃色虛線外框與呼吸燈
                isThisItemHinted && !isCompleted
                  ? "border-amber-400 ring-2 ring-inset ring-amber-400 bg-amber-400/10 animate-pulse"
                  : "border-transparent bg-transparent",
                
                // 除錯模式維持原樣
                debug && "border-2 border-dashed border-red-500 bg-red-500/20",
                
                // 已完成的項目不阻擋滑鼠點擊，但要讓原本的按鈕外框完全透明
                isCompleted ? "pointer-events-none" : "opacity-100"
              )}
              style={{
                left: `${h.x * 100}%`,
                top: `${h.y * 100}%`,
                width: `${h.width * 100}%`,
                height: `${h.height * 100}%`,
                translate: '-50% -50%',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              {/* 🎯 核心功能：物件圖片渲染層 (未完成顯示，完成後淡出縮小) */}
              {h.objectImage === '/pictures/public-v2-qr.png' ? (
                <span aria-hidden="true" className="absolute h-full flex flex-col items-center justify-around bg-[#222044] text-[#ffce55] pointer-events-none transition-opacity duration-500"
                  style={{ aspectRatio: '480 / 890', opacity: isCompleted ? 0 : 1, containerType: 'inline-size' }}>
                  <span className="text-center leading-tight font-bold" style={{ fontSize: '15cqw' }}>掃描 QR Code<br />免費領咖啡券</span>
                  <span className="relative overflow-hidden bg-white" style={{ width: '80%', aspectRatio: '1' }}>
                    <img src="/pictures/public.png" alt="" draggable={false} className="absolute max-w-none"
                      style={{ width: '1670.625%', height: '881.875%', left: '-1246.875%', top: '-181.25%' }} />
                  </span>
                  <span style={{ fontSize: '24cqw' }}>☕</span>
                </span>
              ) : h.objectImage && (
                <img
                  src={h.objectImage}
                  alt=""
                  className={cn("w-full h-full transition-all duration-500 ease-out pointer-events-none",
                    alignArtwork && !h.objectImage?.startsWith('/pictures/entrance-v2-') ? "object-fill" : "object-contain")}
                  style={{
                    opacity: isCompleted ? 0 : 1,
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    transform: `translate(-50%, -50%) scale(${isCompleted ? 0 :
                      h.objectImage?.startsWith('/pictures/entrance-v2-') && h.id !== 'exposed_id_card' ? 1.6 : alignArtwork ? 1 : 2})`,
                    maxWidth: 'none',
                    maxHeight: 'none',
                    filter: isCompleted ? 'blur(4px)' : 'none'
                  }}
                  draggable={false}
                />
              )}

              {/* Pulse effect for uncompleted items */}
              {/* 只有被抽中的唯一提示才顯示驚嘆號脈衝光圈 */}
              {isThisItemHinted && !isCompleted && (
                <div className="relative z-10 pointer-events-none">
                  <div className="absolute inset-0 w-10 h-10 -left-5 -top-5 rounded-full bg-amber-400/50 hotspot-pulse" />
                  <div className="relative w-6 h-6 rounded-full bg-amber-500 shadow-lg border-2 border-white flex items-center justify-center text-white text-[10px] font-black">
                    !
                  </div>
                </div>
              )}
              
              {/* 🎯 懸停標籤說明 (Hover Label) */}
              {!isCompleted && (
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 bg-slate-900/90 text-white text-xs px-2.5 py-1 rounded-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-md z-20 font-bold">
                  {h.label ? `⚠️ ${h.label}` : '⚠️ 檢查該區域'}
                </div>
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
    </div>
    </div>
  );
};
