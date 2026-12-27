import { motion } from 'motion/react';
import { ChevronRight, Laptop, type IconComponent } from '../../components/ui/icons';
import { Icon } from '../../components/ui';
import { machineParams, useT } from '../../lib/i18n';
import { BotCrew } from './art';
import { freeTag } from './offer';
import type { CloudStage } from './setupFlow';
import { StepShell } from './StepShell';
import { rise } from './ui';

function Choice({ icon, title, tag, price, line, onClick, delay }: {
  icon: IconComponent; title: string; tag?: string; price?: string; line: string; onClick: () => void; delay: number;
}) {
  return (
    <motion.button
      {...rise(delay, 10)}
      type="button" onClick={onClick}
      className="ab-press squircle group flex w-full items-center gap-4 rounded-[20px] bg-surface p-5 text-start shadow-[0_0_0_1px_var(--ab-border-subtle)] hover:bg-surface-2 focus-visible:outline-none"
    >
      <span className="squircle flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-surface-2 text-fg group-hover:bg-surface-3"><Icon icon={icon} size={23} /></span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[17px] leading-[22px] font-semibold text-fg">{title}</span>
          {tag ? <span className="ab-pill flex h-[22px] items-center rounded-[6px] bg-success-soft px-2 text-[12.5px] font-semibold text-success">{tag}</span> : null}
        </span>
        {price ? <span className="text-[14.5px] leading-[19px] font-medium text-fg">{price}</span> : null}
        <span className="text-[14px] leading-[19px] text-fg-2">{line}</span>
      </span>
      <Icon icon={ChevronRight} size={18} className="shrink-0 text-muted transition-transform duration-150 group-hover:translate-x-0.5" />
    </motion.button>
  );
}

export function ComputerStep({ onOwn, onBack }: {
  stage: CloudStage;
  price: string;
  offered: boolean;
  onCloud: () => void;
  onOwn: () => void;
  onHave?: () => void;
  onBack: () => void;
}) {
  const t = useT();
  const own = { title: t('onboarding.computer.useThis', machineParams()), line: t('onboarding.computer.useThisLine', machineParams()) };
  return (
    <StepShell
      hero={<BotCrew scale={1.1} />}
      title={t('onboarding.computer.useThis', machineParams())}
      body={t('onboarding.computer.useThisLine', machineParams())}
      width="lg"
      onBack={onBack}
    >
      <div className="mx-auto max-w-[420px]">
        <Choice icon={Laptop} title={own.title} tag={freeTag()} line={own.line} onClick={onOwn} delay={0.14} />
      </div>
    </StepShell>
  );
}
