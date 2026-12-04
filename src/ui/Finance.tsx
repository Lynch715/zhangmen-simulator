import { forecastMonth, type forecastUpgrade } from '../engine/economy';
import { ledgerReport } from '../engine/ledger';
import { Reckon } from './common';
import { useGame } from './context';
import { netColor, signed } from './format';

function monthsLabel(months: number) {
  return Number.isFinite(months) ? `${Math.floor(months * 10) / 10} 月` : '可持续';
}

export function MonthlyChange({ net }: { net: number }) {
  return (
    <small className={`digits ${netColor(net)}`} title="每月净变化预估">
      {signed(net)}/月
    </small>
  );
}

function ReserveWarning({
  resource,
  job,
  months,
  additionalWorkers,
}: {
  resource: string;
  job: string;
  months: number;
  additionalWorkers: number | null;
}) {
  if (months >= 3) return null;
  return (
    <p className="cinnabar">
      {resource}预计仅撑 {monthsLabel(months)}。
      {additionalWorkers === null
        ? `现有可改派人手不足，需补充${resource}。`
        : `再安排 ${additionalWorkers} 名弟子${job}可使收支不再为负。`}
    </p>
  );
}

export function Finance() {
  const { g, openManagement } = useGame();
  const { income, expense, net, monthsLeft, additionalWorkers, nextPayroll, grain } = forecastMonth(g);
  const month = g.ledger.at(-1)!;
  const silverActual = ledgerReport(month, 'silver').net;
  const grainActual = ledgerReport(month, 'grain').net;
  return (
    <section className="card finance" aria-labelledby="finance-heading">
      <div className="row">
        <h3 id="finance-heading">本月收支</h3>
        <span className="sp" />
        <button className="small" onClick={() => openManagement('经营账本')}>
          查看经营账本
        </button>
      </div>
      <p className="dim">按未来三旬的差事、建筑与固定收支估算。</p>
      <div className="grid g2">
        <div>
          <Reckon
            summary={
              <>
                银两 <span className={`digits ${netColor(net)}`}>{signed(net)} 两/月</span>
              </>
            }
          >
            <dl className="kv">
              <dt>经营收入</dt>
              <dd>{income.trade} 两</dd>
              <dt>坊市产出</dt>
              <dd>{income.market} 两</dd>
              <dt>月钱</dt>
              <dd>{expense.wages} 两</dd>
              <dt>建筑维护</dt>
              <dd>{expense.maintenance} 两</dd>
            </dl>
          </Reckon>
          <dl className="kv">
            <dt>本月已入账净额</dt>
            <dd className={netColor(silverActual)}>{signed(silverActual)} 两</dd>
            <dt>按月净额可支撑</dt>
            <dd>{monthsLabel(monthsLeft)}</dd>
            <dt>下次发薪与维护</dt>
            <dd>
              {nextPayroll.turns} 旬后，需 {nextPayroll.due} 两
            </dd>
          </dl>
          {nextPayroll.shortfall > 0 && (
            <p className="cinnabar">
              下次发薪与维护预计缺 {nextPayroll.shortfall} 两，届时可用 {nextPayroll.available} 两。
            </p>
          )}
          <ReserveWarning resource="银两" job="经营" months={monthsLeft} additionalWorkers={additionalWorkers} />
        </div>
        <div>
          <Reckon
            summary={
              <>
                粮食 <span className={`digits ${netColor(grain.net)}`}>{signed(grain.net)}/月</span>
              </>
            }
          >
            <dl className="kv">
              <dt>农耕产出</dt>
              <dd>{grain.income.farming}</dd>
              <dt>农田产出</dt>
              <dd>{grain.income.fields}</dd>
              <dt>每月口粮</dt>
              <dd>{grain.consumption}</dd>
            </dl>
          </Reckon>
          <dl className="kv">
            <dt>本月已入账净额</dt>
            <dd className={netColor(grainActual)}>{signed(grainActual)}</dd>
            <dt>库存可支撑</dt>
            <dd>{monthsLabel(grain.monthsLeft)}</dd>
          </dl>
          <ReserveWarning
            resource="粮食"
            job="农耕"
            months={grain.monthsLeft}
            additionalWorkers={grain.additionalWorkers}
          />
        </div>
      </div>
    </section>
  );
}

export function UpgradeReserve({ silver, monthsLeft, payrollShortfall }: ReturnType<typeof forecastUpgrade>) {
  return (
    <>
      <div className={monthsLeft < 2 ? 'cinnabar' : 'dim'}>
        升级后余银 {silver} 两／
        {Number.isFinite(monthsLeft) ? `可支撑 ${monthsLabel(monthsLeft)}` : monthsLabel(monthsLeft)}
      </div>
      {silver >= 0 && payrollShortfall > 0 && (
        <div className="cinnabar">升级后下次发薪与维护预计缺 {payrollShortfall} 两。</div>
      )}
    </>
  );
}
