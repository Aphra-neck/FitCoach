import type { Profile } from '../types';

export default function AnalyzePage({ profile }: { profile: Profile }) {
  return (
    <div className="page">
      <div className="card">
        <h2>动作分析</h2>
        <p className="muted">
          上传一段训练录像（或摄像头录一段），浏览器的 PoseLandmarker 在本地跑关键点，按 rep 给出幅度、节奏、对称性等问题。视频只在本机处理，不上传。
        </p>
        <div className="todo-grid">
          <div className="todo-cell">
            <b>1 选动作</b>
            <span>深蹲（侧视）· 卧推（侧视）· 弯举（正视）· 侧平举（正视）</span>
          </div>
          <div className="todo-cell">
            <b>2 摆机位</b>
            <span>全身入镜，离 2–3 米，镜头与动作方向垂直</span>
          </div>
          <div className="todo-cell">
            <b>3 看报告</b>
            <span>rep 计数 · 角度曲线 · 每个 rep 的问题与改法</span>
          </div>
        </div>
      </div>

      <div className="card">
        <h3>结合你的档位</h3>
        <p className="muted small">
          {profile.tier === 'beginner'
            ? '新手档重点检查 5 大动作模式：幅度、躯干前倾、离心节奏。'
            : '中手档重点检查孤立动作细节：借力、左右不对称、底部停顿、上臂漂移。'}
        </p>
        <div className="soon-badge">M4 里程碑接入 · 当前为占位页</div>
      </div>
    </div>
  );
}
