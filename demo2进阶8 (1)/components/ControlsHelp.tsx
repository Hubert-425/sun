
import React from 'react';

const KeyCap = ({ label }: { label: string }) => (
  <span className="inline-flex items-center justify-center min-w-[28px] h-[28px] border border-pink-200 bg-white/60 text-pink-900 rounded-lg px-2 text-xs font-bold shadow-sm backdrop-blur-sm mx-1 font-sans whitespace-nowrap">
    {label}
  </span>
);

const ControlsHelp: React.FC = () => {
  return (
    <div className="flex flex-col md:flex-row justify-between w-full max-w-6xl mt-8 gap-6 text-pink-900">
      {/* Nightmare Controls */}
      <div className="relative group w-full md:w-1/2">
        <div className="relative bg-white/30 p-6 rounded-2xl border border-white/50 shadow-lg backdrop-blur-md">
          <h3 className="text-fuchsia-900 text-lg font-bold mb-4 flex items-center tracking-wide uppercase border-b border-fuchsia-200 pb-2">
            <span className="w-3 h-3 bg-fuchsia-900 rounded-full mr-2"></span>
            噩梦队 (深渊)
          </h3>
          
          <div className="space-y-3 font-medium text-sm">
            <div className="flex items-center justify-between">
              <span className="text-fuchsia-900/70">领头球 <span className="text-xs opacity-60">(移动)</span></span>
              <div className="flex flex-col items-center">
                <KeyCap label="W" />
                <div className="flex mt-1">
                  <KeyCap label="A" /><KeyCap label="S" /><KeyCap label="D" />
                </div>
              </div>
            </div>
            
            <div className="flex items-center justify-between border-t border-fuchsia-200/50 pt-2">
              <span className="text-fuchsia-900/70">二号位 <span className="text-xs opacity-60">(旋转)</span></span>
              <div className="flex items-center">
                 <span className="text-[10px] text-fuchsia-800 mr-1 uppercase font-bold">逆</span><KeyCap label="N" />
                 <KeyCap label="B" /><span className="text-[10px] text-fuchsia-800 ml-1 uppercase font-bold">顺</span>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-fuchsia-200/50 pt-2">
              <span className="text-fuchsia-900/70">三号位 <span className="text-xs opacity-60">(旋转)</span></span>
              <div className="flex items-center">
                 <span className="text-[10px] text-fuchsia-800 mr-1 uppercase font-bold">逆</span><KeyCap label="P" />
                 <KeyCap label="O" /><span className="text-[10px] text-fuchsia-800 ml-1 uppercase font-bold">顺</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Dream Controls */}
      <div className="relative group w-full md:w-1/2">
        <div className="relative bg-white/30 p-6 rounded-2xl border border-white/50 shadow-lg backdrop-blur-md">
          <h3 className="text-rose-500 text-lg font-bold mb-4 flex items-center tracking-wide uppercase border-b border-rose-200 pb-2">
            <span className="w-3 h-3 bg-white border border-rose-300 rounded-full mr-2"></span>
            美梦队 (圣光)
          </h3>
          
          <div className="space-y-3 font-medium text-sm">
            <div className="flex items-center justify-between">
              <span className="text-rose-900/70">领头球 <span className="text-xs opacity-60">(移动)</span></span>
              <div className="flex flex-col items-center">
                <KeyCap label="↑" />
                <div className="flex mt-1">
                  <KeyCap label="←" /><KeyCap label="↓" /><KeyCap label="→" />
                </div>
              </div>
            </div>
            
            <div className="flex items-center justify-between border-t border-rose-200/50 pt-2">
              <span className="text-rose-900/70">二号位 <span className="text-xs opacity-60">(旋转)</span></span>
              <div className="flex items-center">
                 <span className="text-[10px] text-rose-700 mr-1 uppercase font-bold">逆</span><KeyCap label="2" />
                 <KeyCap label="1" /><span className="text-[10px] text-rose-700 ml-1 uppercase font-bold">顺</span>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-rose-200/50 pt-2">
              <span className="text-rose-900/70">三号位 <span className="text-xs opacity-60">(旋转)</span></span>
              <div className="flex items-center">
                 <span className="text-[10px] text-rose-700 mr-1 uppercase font-bold">逆</span><KeyCap label="9" />
                 <KeyCap label="8" /><span className="text-[10px] text-rose-700 ml-1 uppercase font-bold">顺</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ControlsHelp;
