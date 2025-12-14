
import React, { useState, useEffect } from 'react';
import GameCanvas from './components/GameCanvas';
import TeamSelectionCanvas from './components/TeamSelectionCanvas';
import ControlsHelp from './components/ControlsHelp';
import ParticleTitle from './components/ParticleTitle'; 
import { TeamType } from './types';
import { audio } from './utils/audio';

const KeyCap = ({ label }: { label: string }) => (
  <span className="inline-flex items-center justify-center min-w-[24px] h-[24px] border border-pink-300 bg-white text-pink-900 rounded-md px-1.5 text-xs font-bold shadow-sm mx-0.5 font-sans">
    {label}
  </span>
);

export default function App() {
  const [gameState, setGameState] = useState<'START' | 'TUTORIAL' | 'TEAM_SELECTION' | 'PLAYING' | 'GAMEOVER'>('START');
  const [winner, setWinner] = useState<TeamType | null>(null);
  const [winReason, setWinReason] = useState<'TIMEOUT' | 'ELIMINATION' | null>(null);
  const [drawQuote, setDrawQuote] = useState<string>('');

  // Init audio on mount (muted until interaction usually, but we set theme)
  useEffect(() => {
    if (gameState === 'START' || gameState === 'TUTORIAL' || gameState === 'TEAM_SELECTION') {
       audio.setMusic('CALM');
    }
  }, [gameState]);

  const handleStartRequest = () => {
    audio.playClick();
    setGameState('TEAM_SELECTION');
    setWinner(null);
    setWinReason(null);
  };

  const handleTeamSelectionComplete = () => {
    setGameState('PLAYING');
  };

  const handleGameOver = (team: TeamType, reason: 'TIMEOUT' | 'ELIMINATION') => {
    setWinner(team);
    setWinReason(reason);
    setGameState('GAMEOVER');
    if (team === TeamType.DRAW) {
        setDrawQuote(Math.random() > 0.5 ? '我睡了吗！？' : '才睡多久！？');
    }
  };

  const handleRestart = () => {
      audio.playClick();
      setGameState('TEAM_SELECTION');
      setWinner(null);
      setWinReason(null);
  };

  const handleQuitGame = () => {
      audio.playClick();
      setGameState('START');
      setWinner(null);
      setWinReason(null);
  };
  
  const handleTutorialClick = () => {
      audio.playClick();
      setGameState('TUTORIAL');
  };

  const renderGameOverContent = () => {
      if (!winner || !winReason) return null;

      if (winner === TeamType.DRAW) {
          return (
              <>
                <h2 className="text-5xl font-bold text-pink-800 mb-6 drop-shadow-md">{drawQuote}</h2>
                <h3 className="text-3xl text-pink-900/40 font-light tracking-[0.3em] mb-10 uppercase">
                    平局
                </h3>
              </>
          );
      }

      if (winner === TeamType.NIGHTMARE) {
          if (winReason === 'ELIMINATION') {
              return (
                  <>
                    <h2 className="text-6xl font-bold text-transparent bg-clip-text bg-gradient-to-br from-purple-800 to-indigo-900 mb-6 drop-shadow-sm">心惊胆战！！！</h2>
                    <h3 className="text-3xl text-pink-900/40 font-light tracking-[0.3em] mb-10 uppercase">
                        噩梦队获胜！
                    </h3>
                  </>
              );
          } else {
              return (
                  <>
                    <h2 className="text-6xl font-bold text-transparent bg-clip-text bg-gradient-to-br from-purple-800 to-indigo-900 mb-6 drop-shadow-sm">睡得难受...</h2>
                    <h3 className="text-3xl text-pink-900/40 font-light tracking-[0.3em] mb-10 uppercase">
                        噩梦队获胜
                    </h3>
                  </>
              );
          }
      }

      if (winner === TeamType.DREAM) {
          if (winReason === 'ELIMINATION') {
              return (
                  <>
                    <h2 className="text-6xl font-bold text-transparent bg-clip-text bg-gradient-to-br from-rose-500 to-pink-600 mb-6 drop-shadow-sm">美梦成真！！！</h2>
                    <h3 className="text-3xl text-pink-900/40 font-light tracking-[0.3em] mb-10 uppercase">
                        美梦队获胜！
                    </h3>
                  </>
              );
          } else {
              return (
                  <>
                    <h2 className="text-6xl font-bold text-transparent bg-clip-text bg-gradient-to-br from-rose-500 to-pink-600 mb-6 drop-shadow-sm">睡得不错...</h2>
                    <h3 className="text-3xl text-pink-900/40 font-light tracking-[0.3em] mb-10 uppercase">
                        美梦队获胜
                    </h3>
                  </>
              );
          }
      }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center p-4 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-white via-white to-pink-100">
      
      <div className="relative w-full max-w-[1280px] aspect-video rounded-2xl overflow-hidden shadow-2xl bg-black">
        
        <div className={`absolute inset-0 transition-all duration-700 ${
            gameState === 'PLAYING' || gameState === 'GAMEOVER' 
            ? '' 
            : 'filter blur-md brightness-75 scale-105' 
        }`}>
            <GameCanvas 
                gameActive={gameState === 'PLAYING'} 
                onGameOver={handleGameOver} 
                onRestart={handleRestart}
                onQuit={handleQuitGame}
            />
        </div>

        {gameState === 'TEAM_SELECTION' && (
            <div className="absolute inset-0 z-10">
                <TeamSelectionCanvas onComplete={handleTeamSelectionComplete} />
            </div>
        )}

        {/* Start Overlay */}
        {gameState === 'START' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center z-20 animate-in fade-in duration-500">
            {/* Added overflow-visible to prevent particle clipping */}
            <div className="bg-white/60 p-12 rounded-3xl border border-white shadow-[0_20px_60px_rgba(251,207,232,0.4)] text-center w-full max-w-4xl relative overflow-visible group backdrop-blur-sm z-30">
                {/* Fixed Pink Bar clipping by adding rounded-t-3xl matching parent */}
                <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-pink-200 to-rose-300 rounded-t-3xl"></div>
                
                <div className="mb-2 w-full h-48 flex justify-center relative z-40">
                    <ParticleTitle />
                </div>
                
                <p className="mb-10 text-pink-900/70 text-xl font-light tracking-widest mt-4">
                    今晚会做什么梦呢？
                </p>
                
                <button 
                    onClick={handleStartRequest}
                    className="px-16 py-5 bg-gradient-to-r from-pink-400 to-rose-400 text-white rounded-full font-bold text-xl shadow-xl hover:shadow-pink-300/50 transition-all duration-300 transform hover:-translate-y-1 tracking-widest"
                >
                    开始仪式
                </button>
            </div>

            {/* Tutorial Button */}
            <div className="absolute bottom-8 right-8 z-30">
                <button
                    onClick={handleTutorialClick}
                    className="flex items-center gap-2 px-6 py-3 bg-white/80 hover:bg-white text-pink-900 rounded-2xl font-bold shadow-md hover:shadow-lg transition-all border border-pink-100 group"
                >
                    <span className="bg-pink-50 p-1 rounded-full group-hover:bg-pink-100 transition-colors">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                        </svg>
                    </span>
                    游戏教程
                </button>
            </div>
          </div>
        )}

        {/* Tutorial Overlay */}
        {gameState === 'TUTORIAL' && (
            <div className="absolute inset-0 bg-white/95 backdrop-blur-md z-30 flex flex-col p-8 overflow-y-auto">
                <button 
                    onClick={() => { audio.playClick(); setGameState('START'); }}
                    className="self-start flex items-center gap-2 px-5 py-2.5 bg-pink-100 hover:bg-pink-200 text-pink-900 rounded-xl font-bold transition-all mb-6"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
                    </svg>
                    返回首页
                </button>

                <div className="max-w-6xl mx-auto w-full pb-12">
                     <div className="bg-gradient-to-r from-rose-50 to-pink-50 p-8 rounded-3xl border border-pink-100 mb-8 shadow-sm">
                        <h2 className="text-2xl font-bold text-pink-900 mb-3 flex items-center gap-2">
                           🌙 背景设定
                        </h2>
                        <p className="text-pink-900/80 leading-relaxed font-medium">
                            在梦境的世界，你的一举一动都会影响梦境主人。在梦境主人8个小时的睡眠中（游戏实际4分钟倒计时），你需要尽可能让团队胜利，影响梦境主人的睡眠。
                        </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        <div className="bg-pink-50 p-6 rounded-3xl border border-pink-100">
                            <h2 className="text-2xl font-bold text-rose-600 mb-4 flex items-center gap-2">
                                <span className="text-3xl">🎮</span> 核心机制
                            </h2>
                            <ul className="space-y-4 text-pink-900/80 font-medium text-sm">
                                <li className="flex items-start gap-3">
                                    <span className="bg-rose-200 text-rose-800 rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">1</span>
                                    <div>
                                        <strong className="block text-pink-900 text-base">梦境吞噬</strong>
                                        一方的领头梦境撞击另一方的尾部梦境，即可将其吞噬并加入自己队伍。
                                    </div>
                                </li>
                                <li className="flex items-start gap-3">
                                    <span className="bg-rose-200 text-rose-800 rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">2</span>
                                    <div>
                                        <strong className="block text-pink-900 text-base">梦境同化</strong>
                                        当一方成功吞噬梦境后，会进入梦境同化期（7秒），期间无法再次进行吞噬，另一方会进入梦境混乱期（7秒），也无法进行吞噬
                                    </div>
                                </li>
                                <li className="flex items-start gap-3">
                                    <span className="bg-rose-200 text-rose-800 rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">3</span>
                                    <div>
                                        <strong className="block text-pink-900 text-base">梦境跃迁</strong>
                                        领头梦境停止移动后队伍会进入梦境空白期，即可开始蓄力。当队伍内所有梦境进入空白期，蓄力值满时，再次移动会快速跃迁至下一个梦境，触发短暂的高速冲刺。
                                    </div>
                                </li>
                                <li className="flex items-start gap-3">
                                    <span className="bg-rose-200 text-rose-800 rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">4</span>
                                    <div>
                                        <strong className="block text-pink-900 text-base">梦中梦</strong>
                                        地图会随机刷新白色光球（存在30秒）。吃掉它即可在队伍中孕育一个梦中梦（持续30秒），期间若被对方抓获，则尾部梦境消散，进入下一层梦中梦，即队伍不会减员，敌方队伍不会增员。
                                    </div>
                                </li>
                                <li className="flex items-start gap-3">
                                    <span className="bg-rose-200 text-rose-800 rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">5</span>
                                    <div>
                                        <strong className="block text-pink-900 text-base">梦境塌缩</strong>
                                        随着时间流逝，梦境主人会越来越清晰，梦境的活动空间会塌缩
                                    </div>
                                </li>
                                <li className="flex items-start gap-3">
                                    <span className="bg-rose-200 text-rose-800 rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">6</span>
                                    <div>
                                        <strong className="block text-pink-900 text-base">梦境纠缠</strong>
                                        随着队伍内梦境数量增加，梦境之间会相互纠缠，降低队伍移速
                                    </div>
                                </li>
                                <li className="flex items-start gap-3">
                                    <span className="bg-rose-200 text-rose-800 rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">7</span>
                                    <div>
                                        <strong className="block text-pink-900 text-base">获胜条件</strong>
                                        吞噬掉敌方所有梦境则获胜，或者在4分钟倒计时结束时梦境数多者获胜。
                                    </div>
                                </li>
                            </ul>
                        </div>

                        {/* Right Column Container */}
                        <div className="flex flex-col gap-6">
                            {/* Controls Section */}
                            <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                                <h2 className="text-2xl font-bold text-fuchsia-900 mb-4 flex items-center gap-2">
                                    <span className="text-3xl">🕹️</span> 操控指南
                                </h2>
                                <div className="space-y-6">
                                    {/* Dream Team */}
                                    <div className="border-l-4 border-rose-300 pl-4">
                                        <h3 className="text-rose-500 font-bold text-lg mb-2">美梦队 (右侧/白色)</h3>
                                        <div className="space-y-2 text-sm text-gray-600">
                                            <div className="flex justify-between items-center">
                                                <span>1号位 (领队)</span>
                                                <div><KeyCap label="↑" /><KeyCap label="↓" /><KeyCap label="←" /><KeyCap label="→" /> 移动</div>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span>2号位 (旋转)</span>
                                                <div>
                                                    <span className="text-[10px] text-rose-700 mr-1 uppercase font-bold">逆时针</span><KeyCap label="2" />
                                                    <KeyCap label="1" /><span className="text-[10px] text-rose-700 ml-1 uppercase font-bold">顺时针</span>
                                                </div>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span>3号位 (旋转)</span>
                                                <div>
                                                    <span className="text-[10px] text-rose-700 mr-1 uppercase font-bold">逆时针</span><KeyCap label="9" />
                                                    <KeyCap label="8" /><span className="text-[10px] text-rose-700 ml-1 uppercase font-bold">顺时针</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    {/* Nightmare Team */}
                                    <div className="border-l-4 border-fuchsia-800 pl-4">
                                        <h3 className="text-fuchsia-900 font-bold text-lg mb-2">噩梦队 (左侧/黑色)</h3>
                                        <div className="space-y-2 text-sm text-gray-600">
                                            <div className="flex justify-between items-center">
                                                <span>1号位 (领队)</span>
                                                <div><KeyCap label="W" /><KeyCap label="S" /><KeyCap label="A" /><KeyCap label="D" /> 移动</div>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span>2号位 (旋转)</span>
                                                <div>
                                                    <span className="text-[10px] text-fuchsia-800 mr-1 uppercase font-bold">逆时针</span><KeyCap label="N" />
                                                    <KeyCap label="B" /><span className="text-[10px] text-fuchsia-800 ml-1 uppercase font-bold">顺时针</span>
                                                </div>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span>3号位 (旋转)</span>
                                                <div>
                                                    <span className="text-[10px] text-fuchsia-800 mr-1 uppercase font-bold">逆时针</span><KeyCap label="P" />
                                                    <KeyCap label="O" /><span className="text-[10px] text-fuchsia-800 ml-1 uppercase font-bold">顺时针</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Supplementary Mechanics */}
                            <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 shadow-sm">
                                <h2 className="text-2xl font-bold text-slate-700 mb-4 flex items-center gap-2">
                                    <span className="text-3xl">⚡</span> 补充机制
                                </h2>
                                <div className="text-slate-600 text-sm space-y-4 font-medium leading-relaxed">
                                    <p>
                                        <span className="block font-bold text-slate-800 mb-1">1. 蓄力与加速档位</span>
                                        两队初始移动速度一致。队伍的蓄力速度按人数 (1至5个) 分为五档：
                                        <br />
                                        <span className="text-xs bg-slate-200 px-1 rounded">1.0s</span> <span className="text-xs bg-slate-200 px-1 rounded">1.25s</span> <span className="text-xs bg-slate-200 px-1 rounded">1.5s</span> <span className="text-xs bg-slate-200 px-1 rounded">1.75s</span> <span className="text-xs bg-slate-200 px-1 rounded">2.0s</span>
                                        <br />
                                        蓄力后获得的加速效果时间也分为五档：
                                        <br />
                                        <span className="text-xs bg-rose-100 text-rose-800 px-1 rounded">0.100s</span> <span className="text-xs bg-rose-100 text-rose-800 px-1 rounded">0.125s</span> <span className="text-xs bg-rose-100 text-rose-800 px-1 rounded">0.150s</span> <span className="text-xs bg-rose-100 text-rose-800 px-1 rounded">0.175s</span> <span className="text-xs bg-rose-100 text-rose-800 px-1 rounded">0.200s</span>
                                    </p>
                                    <p>
                                        <span className="block font-bold text-slate-800 mb-1">2. 速度惩罚</span>
                                        以三个队员为基础，队伍每增加一个队员，整体移速降低 <span className="font-bold text-red-500">10%</span>。
                                    </p>
                                </div>
                            </div>
                        </div>

                    </div>
                </div>
            </div>
        )}

        {gameState === 'GAMEOVER' && (
          <div className="absolute inset-0 bg-white/40 flex flex-col items-center justify-center backdrop-blur-md z-20 animate-in fade-in duration-500">
             <div className="p-16 bg-white/90 rounded-3xl shadow-2xl text-center border border-white relative min-w-[500px]">
                {renderGameOverContent()}
                
                <div className="flex flex-col gap-4 items-center">
                    <button 
                        onClick={handleRestart}
                        className="w-48 px-8 py-3 bg-pink-50 text-pink-900 hover:bg-pink-100 rounded-full font-bold border border-pink-200 transition-all text-sm uppercase tracking-widest shadow-sm hover:shadow-md"
                    >
                        再玩一次
                    </button>
                    
                    <button 
                        onClick={handleQuitGame}
                        className="w-48 px-8 py-3 bg-transparent text-pink-900/60 hover:text-pink-900 hover:bg-white/50 rounded-full font-bold transition-all text-sm uppercase tracking-widest"
                    >
                        返回主页
                    </button>
                </div>
             </div>
          </div>
        )}
      </div>

      {gameState !== 'TUTORIAL' && <ControlsHelp />}

      <footer className="mt-12 text-pink-900/30 text-[10px] font-bold tracking-widest uppercase">
         流体动力引擎 // v3.1.0
      </footer>
    </div>
  );
}
