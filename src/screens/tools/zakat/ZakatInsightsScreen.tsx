import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { History, Plus } from 'lucide-react-native';
import { dayjs } from '../../../utils/dayjs';
import type { ToolsStackParamList } from '../../../navigation/types';
import {
  computeInsights,
  formatInrPaise,
  PAYMENT_CATEGORY_LABEL,
  prettyDate,
  validDay,
} from '../../../features/zakat';
import {
  Button,
  Heading,
  Label,
  Meter,
  Missing,
  Money,
  Page,
  z,
  useLedger,
  useNav,
  useHomeTheme,
} from './ZakatUI';

export function ZakatInsightsScreen() {
  const nav = useNav();
  const id =
    useRoute<RouteProp<ToolsStackParamList, 'ZakatInsights'>>().params?.cycleId;
  const { cycle, payments, balance } = useLedger(id);
  const c = useHomeTheme();
  const insights = useMemo(() => computeInsights(payments), [payments]);
  const months = useMemo(
    () =>
      Object.entries(insights.byMonth)
        .sort(([a], [b]) => b.localeCompare(a))
        .slice(0, 6),
    [insights.byMonth],
  );
  if (!cycle || !balance) return <Missing title="Insights" />;
  const total = balance.paidPaise;
  const largest = insights.largestPayment;
  const max = Math.max(1, ...months.map(([, amount]) => amount));
  const params = { cycleId: cycle.id };
  return (
    <Page
      title="Insights"
      hero={
        <View style={z.tight}>
          <Text style={z.kicker}>
            {cycle.label}
            {cycle.archived ? ' · Archived' : ''}
          </Text>
          <Money hero amount={total} />
          <Text style={z.detail}>
            {payments.length}{' '}
            {payments.length === 1 ? 'payment recorded' : 'payments recorded'}
          </Text>
        </View>
      }
    >
      {!largest ? (
        <>
          <Heading>No payments yet</Heading>
          <Label muted>
            Payment records for this cycle will appear here by category and
            month.
          </Label>
          {!cycle.archived && (
            <Button
              label="Record payment"
              icon={Plus}
              onPress={() => nav.navigate('ZakatAddPayment', params)}
            />
          )}
        </>
      ) : (
        <>
          <Heading>Where it went</Heading>
          {insights.byCategory.map(({ category, totalPaise }) => {
            const share = total ? totalPaise / total : 0;
            return (
              <View key={category} style={z.group}>
                <View style={z.line}>
                  <Label>
                    {PAYMENT_CATEGORY_LABEL[category] ?? 'Other'} ·{' '}
                    {Math.round(share * 100)}%
                  </Label>
                  <Money amount={totalPaise} />
                </View>
                <Meter fraction={share} />
              </View>
            );
          })}
          <View style={[z.card, { backgroundColor: c.soft }]}>
            <Label>Largest payment</Label>
            <Money amount={largest.amountPaise} />
            <Label muted>
              {PAYMENT_CATEGORY_LABEL[largest.category]} ·{' '}
              {prettyDate(largest.paidAtIso)}
            </Label>
            {insights.mostFrequentCategory && (
              <Label muted>
                Most frequent ·{' '}
                {PAYMENT_CATEGORY_LABEL[insights.mostFrequentCategory]}
              </Label>
            )}
          </View>
          <View style={z.tight}>
            <Heading>Monthly payments</Heading>
            <Label muted>Up to six most recent months with payments.</Label>
          </View>
          {months.map(([month, amount]) => (
            <View key={month} style={z.tight}>
              <View style={z.line}>
                <Label>
                  {validDay(month + '-01')
                    ? dayjs(month + '-01').format('MMMM YYYY')
                    : 'Unknown date'}
                </Label>
                <Label accent>{formatInrPaise(amount)}</Label>
              </View>
              <Meter fraction={amount / max} />
            </View>
          ))}
          <Button
            soft
            label="View payment history"
            icon={History}
            onPress={() => nav.navigate('ZakatPaymentHistory', params)}
          />
        </>
      )}
    </Page>
  );
}
