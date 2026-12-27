import { useState } from 'react';
import { Modal } from './ui.js';

const MEDICAL_SECTIONS = [
  {
    title: '健康问题',
    eyebrow: 'CONDITIONS',
    description: '长期健康问题、诊断与关注事项',
    testId: 'angelica-medical-conditions',
  },
  {
    title: '病程记录',
    eyebrow: 'COURSE',
    description: '症状、变化与随访记录',
    testId: 'angelica-medical-course',
  },
  {
    title: '就诊记录',
    eyebrow: 'VISITS',
    description: '就诊时间、机构与医生记录',
    testId: 'angelica-medical-visits',
  },
  {
    title: '详细病历',
    eyebrow: 'DETAILS',
    description: '检查、用药与完整病史资料',
    testId: 'angelica-medical-details',
  },
] as const;

export function MedicalPage() {
  const [noticeOpen, setNoticeOpen] = useState(false);

  return (
    <div className="ag-business ag-medical-page" data-testid="angelica-medical-page">
      <header className="ag-business-head">
        <div>
          <span className="ag-module-eyebrow">MEDICAL</span>
          <h2 className="ag-health-title">医疗</h2>
          <p className="ag-health-subtitle">健康问题、病程记录与就诊资料；独立于健康观测数据</p>
        </div>
        <div className="ag-business-actions">
          <button
            type="button"
            className="ag-button-primary"
            onClick={() => setNoticeOpen(true)}
            data-testid="angelica-medical-add"
          >
            ＋ 新建记录
          </button>
        </div>
      </header>

      <div className="ag-medical-note" role="status">
        当前版本尚未接入医疗资料存储。以下目录仅展示空态，不会写入 concepts 或 observations。
      </div>

      <div className="ag-medical-grid">
        {MEDICAL_SECTIONS.map((section) => (
          <section className="ag-module ag-medical-card" key={section.testId} data-testid={section.testId}>
            <span className="ag-module-eyebrow">{section.eyebrow}</span>
            <h3 className="ag-module-title">{section.title}</h3>
            <p className="ag-medical-description">{section.description}</p>
            <p className="ag-medical-empty">暂无数据</p>
          </section>
        ))}
      </div>

      {noticeOpen ? (
        <Modal
          title="医疗资料尚未接入"
          eyebrow="MEDICAL"
          onClose={() => setNoticeOpen(false)}
          testId="angelica-medical-notice"
          footer={
            <button type="button" className="ag-button-primary" onClick={() => setNoticeOpen(false)}>
              知道了
            </button>
          }
        >
          <p>
            当前 Host 只有健康观测、饮食与训练接口，医疗目录还没有对应的数据表和 API。
            本轮不写入任何虚构记录，也不把医疗资料混入 concepts/observations。
          </p>
        </Modal>
      ) : null}
    </div>
  );
}
