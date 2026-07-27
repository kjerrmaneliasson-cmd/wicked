import type { AppData, CashflowScenario } from "@/types";
import { addDaysIso, todayIso } from "@/lib/format";

export interface DayForecast {
  date: string;
  inflow: number;
  outflow: number;
  net: number;
  balance: number;
}

export function buildDailyForecast(
  data: AppData,
  scenario: CashflowScenario,
  days = 90,
): DayForecast[] {
  const start = todayIso();
  let balance = data.settings.bankBalance;
  const result: DayForecast[] = [];

  for (let i = 0; i <= days; i += 1) {
    const date = addDaysIso(start, i);
    const events = data.cashflowEvents.filter(
      (e) => !e.archivedAt && e.date === date,
    );

    let inflow = 0;
    let outflow = 0;

    for (const event of events) {
      const weighted = event.amount * event.scenarioWeights[scenario];
      if (weighted >= 0) inflow += weighted;
      else outflow += Math.abs(weighted);
    }

    for (const cost of data.recurringCosts.filter((c) => c.active)) {
      const day = Number(date.slice(8, 10));
      if (day === cost.dayOfMonth) {
        outflow += cost.amount;
      }
    }

    const net = inflow - outflow;
    balance += net;
    result.push({ date, inflow, outflow, net, balance });
  }

  return result;
}
