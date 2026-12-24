import { useMemo, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { Plus } from 'lucide-react-native';
import { MotionPressable } from '../../../components/atoms/MotionPressable';
import type { ToolsStackParamList } from '../../../navigation/types';
import {
  PAYMENT_CATEGORIES,
  PAYMENT_CATEGORY_LABEL,
  type ZakatPaymentCategory,
} from '../../../features/zakat';
import {
  Button,
  Choice,
  Heading,
  Label,
  Missing,
  Money,
  Page,
  PaymentRow,
  sky,
  useLedger,
  useNav,
  z,
  night,
} from './ZakatUI';

export function ZakatPaymentHistoryScreen() {
  const { params } =
    useRoute<RouteProp<ToolsStackParamList, 'ZakatPaymentHistory'>>();
  const nav = useNav();
  const { cycle, payments } = useLedger(params?.cycleId);
  const [filter, setFilter] = useState<ZakatPaymentCategory | null>(null);
  const list = useMemo(
    () => (filter ? payments.filter(p => p.category === filter) : payments),
    [payments, filter],
  );
  const total = useMemo(
    () => list.reduce((sum, p) => sum + p.amountPaise, 0),
    [list],
  );
  if (!cycle) return <Missing title="Payment history" />;
  const add = () => nav.navigate('ZakatAddPayment', { cycleId: cycle.id });
  return (
    <Page
      list
      title="Payment history"
      action={
        !cycle.archived ? (
          <MotionPressable
            accessibilityLabel="Record payment"
            style={z.hit}
            onPress={add}
          >
            <Plus color={sky.accent} size={24} />
          </MotionPressable>
        ) : undefined
      }
    >
      <FlatList
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={5}
        data={list}
        keyExtractor={p => p.id}
        contentContainerStyle={[z.scroll, z.listTop]}
        ListHeaderComponent={
          <View style={[z.column, z.body]}>
            <View style={[z.card, { backgroundColor: night }]}>
              <Text style={z.kicker}>
                {cycle.label}
                {cycle.archived ? ' · Archived' : ''}
              </Text>
              <Money hero amount={total} />
              <Text style={z.detail}>
                {list.length} {list.length === 1 ? 'payment' : 'payments'} ·{' '}
                {filter ? PAYMENT_CATEGORY_LABEL[filter] : 'All categories'}
              </Text>
            </View>
            {!!payments.length && (
              <>
                <View style={z.choices}>
                  <Choice
                    label="All"
                    selected={!filter}
                    onPress={() => setFilter(null)}
                  />
                  {PAYMENT_CATEGORIES.map(cat => (
                    <Choice
                      key={cat}
                      label={PAYMENT_CATEGORY_LABEL[cat]}
                      selected={cat === filter}
                      onPress={() => setFilter(cat)}
                    />
                  ))}
                </View>
                <Label muted>
                  {cycle.archived
                    ? 'Restore this cycle to edit records.'
                    : 'Newest first · Tap a payment to edit it.'}
                </Label>
              </>
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={[z.column, z.body]}>
            <Heading>
              {filter ? 'No matching payments' : 'No payments yet'}
            </Heading>
            {!filter && !cycle.archived && (
              <Button label="Record payment" icon={Plus} onPress={add} />
            )}
          </View>
        }
        renderItem={({ item }) => (
          <View style={[z.column, z.body]}>
            <PaymentRow payment={item} readOnly={cycle.archived} />
          </View>
        )}
      />
    </Page>
  );
}
