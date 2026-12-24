import { useMemo, useRef, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { type RouteProp, useRoute } from '@react-navigation/native';
import {
  Archive,
  ArchiveRestore,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react-native';
import { useZakatStore } from '../../../store/zakatStore';
import { useAuthStore } from '../../../store/authStore';
import { AppAlert } from '../../../components/organisms/AppAlert/AppAlert';
import {
  cycleError,
  hasZakatTarget,
  cycleOverview,
  suggestCycleName,
  formatInrPaise,
  localDate,
  orderedCycles,
  paiseInput,
  parsePaise,
  prettyDate,
} from '../../../features/zakat';
import type { ToolsStackParamList } from '../../../navigation/types';
import {
  Button,
  Choice,
  Field,
  Heading,
  Label,
  Missing,
  Page,
  z,
  useActiveCycle,
  useHomeTheme,
  useNav,
} from './ZakatUI';
import { DateField } from './DateField';

export function ZakatCycleManageScreen() {
  const nav = useNav();
  const c = useHomeTheme();
  const active = useActiveCycle();
  const [archived, setArchived] = useState(false);
  const cycles = useZakatStore(s => s.cyclesById);
  const ids = useZakatStore(s => s.cycleIds);
  const payments = useZakatStore(s => s.paymentsById);
  const all = useMemo(() => orderedCycles(cycles, ids), [cycles, ids]);
  const { totals, remaining, unset } = useMemo(
    () => cycleOverview(all, payments),
    [all, payments],
  );
  const list = all.filter(cycle => !!cycle.archived === archived);
  return (
    <Page list title="Zakat cycles">
      <FlatList
        data={list}
        keyExtractor={item => item.id}
        initialNumToRender={5}
        windowSize={5}
        contentContainerStyle={[z.column, z.body, z.scroll, z.listTop]}
        ListHeaderComponent={
          <View style={z.group}>
            <View style={z.line}>
              <Heading>Choose a cycle</Heading>
            </View>
            {!archived && list.length > 1 ? (
              <View style={z.tight}>
                <Label accent>
                  {formatInrPaise(remaining)} left across open targets
                </Label>
                <Label muted>
                  {unset
                    ? unset +
                      (unset === 1 ? ' cycle has' : ' cycles have') +
                      ' no target. '
                    : ''}
                  Extra payments stay in their own cycle.
                </Label>
              </View>
            ) : (
              <Label muted>
                {archived
                  ? 'Archived records are read-only until restored.'
                  : 'Each cycle keeps its own target and payments.'}
              </Label>
            )}
            <Button
              label="New cycle"
              icon={Plus}
              onPress={() => nav.navigate('ZakatCycleEdit')}
            />
            <View style={z.choices}>
              <Choice
                label="Open"
                selected={!archived}
                onPress={() => setArchived(false)}
              />
              <Choice
                label="Archived"
                selected={archived}
                onPress={() => setArchived(true)}
              />
            </View>
          </View>
        }
        ListEmptyComponent={
          <Label muted>
            {archived
              ? 'No archived cycles.'
              : 'No open cycles. Create one or restore a cycle from the archive.'}
          </Label>
        }
        renderItem={({ item }) => {
          const selected = active?.id === item.id;
          const params = { cycleId: item.id };
          const paid = totals.get(item.id) ?? 0;
          return (
            <View
              style={[
                z.card,
                { backgroundColor: selected ? c.soft : c.surface },
              ]}
            >
              <View style={z.line}>
                <Heading>{item.label}</Heading>
                {selected && <Label accent>Selected</Label>}
              </View>
              <Label muted>
                {prettyDate(item.startDateIso)}
                {item.endDateIso ? ' – ' + prettyDate(item.endDateIso) : ''}
              </Label>
              <Label>
                Paid {formatInrPaise(paid)} ·{' '}
                {hasZakatTarget(item)
                  ? 'Target ' + formatInrPaise(item.totalZakatPaise)
                  : 'No target'}
              </Label>
              <View style={z.choices}>
                {!archived && !selected && (
                  <Choice
                    label="Select"
                    selected
                    onPress={() => {
                      useZakatStore.getState().setActiveCycle(item.id);
                      nav.goBack();
                    }}
                  />
                )}
                <Choice
                  label={archived ? 'Details' : 'Edit'}
                  selected={false}
                  onPress={() => nav.navigate('ZakatCycleEdit', params)}
                />
                <Choice
                  label="History"
                  selected={false}
                  onPress={() => nav.navigate('ZakatPaymentHistory', params)}
                />
                <Choice
                  label="Insights"
                  selected={false}
                  onPress={() => nav.navigate('ZakatInsights', params)}
                />
              </View>
            </View>
          );
        }}
      />
    </Page>
  );
}

export function ZakatCycleEditScreen() {
  const nav = useNav();
  const id =
    useRoute<RouteProp<ToolsStackParamList, 'ZakatCycleEdit'>>().params
      ?.cycleId;
  const cycle = useZakatStore(st => (id ? st.cyclesById[id] : undefined));
  const original = useRef(cycle).current;
  const uid = useAuthStore(s => s.firebaseUser?.uid ?? null);
  const [label, setLabel] = useState(
    () =>
      original?.label ?? suggestCycleName(useZakatStore.getState().cyclesById),
  );
  const [date, setDate] = useState(original?.startDateIso ?? localDate());
  const [end, setEnd] = useState(original?.endDateIso ?? '');
  const [total, setTotal] = useState(
    original && hasZakatTarget(original)
      ? paiseInput(original.totalZakatPaise)
      : '',
  );
  const [wealth, setWealth] = useState(
    original?.zakatableWealthPaise != null
      ? paiseInput(original.zakatableWealthPaise)
      : '',
  );
  const [note, setNote] = useState(original?.notes ?? '');
  const saved = useRef(false);
  const [error, setError] = useState('');
  const title = id
    ? cycle?.archived
      ? 'Archived cycle'
      : 'Cycle details'
    : 'New cycle';
  if (id && !cycle) return <Missing title={title} />;
  const amount = total.trim() ? parsePaise(total) : 0;
  const net = wealth.trim() ? parsePaise(wealth) : null;
  const current = () => {
    if (saved.current) return false;
    if (
      id &&
      (!original ||
        original.updatedAtMs !==
          useZakatStore.getState().cyclesById[id]?.updatedAtMs)
    ) {
      AppAlert.show(
        'Cycle changed',
        'Reopen this cycle to see the latest version.',
      );
      return false;
    }
    return true;
  };
  function save() {
    if (!current()) return;
    if (!label.trim()) return setError('Enter a cycle name.');
    if (amount === null || (wealth.trim() && net === null))
      return setError(
        'Enter valid rupee amounts with up to two decimal places.',
      );
    const input = {
      label: label.trim(),
      startDateIso: date,
      endDateIso: end || null,
      year:
        original?.startDateIso === date
          ? original.year
          : Number(date.slice(0, 4)),
      totalZakatPaise: amount,
      zakatableWealthPaise: net,
      targetSet: !!total.trim(),
      notes: note.trim(),
    };
    const issue = cycleError(input);
    if (issue) return setError(issue);
    function commit() {
      if (!current()) return;
      const state = useZakatStore.getState();
      saved.current = true;
      if (id) {
        state.updateCycle(id, input);
        nav.goBack();
      } else {
        state.createCycle(input);
        nav.popTo('ZakatHome');
      }
    }
    if (original && original.totalZakatPaise !== amount) {
      AppAlert.show(
        'Change target?',
        formatInrPaise(original.totalZakatPaise) +
          ' will change to ' +
          formatInrPaise(amount) +
          '. Existing payments stay unchanged.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Save', onPress: commit },
        ],
        { variant: 'info' },
      );
    } else commit();
  }
  function archive() {
    if (!cycle || !current()) return;
    const { id: key, archived } = cycle;
    const state = useZakatStore.getState();
    state.updateCycle(key, { archived: !archived });
    if (archived) state.setActiveCycle(key);
    nav.popTo('ZakatHome');
  }
  function remove() {
    if (!cycle || !current()) return;
    const key = cycle.id;
    const count = Object.values(useZakatStore.getState().paymentsById).filter(
      p => p.cycleId === key,
    ).length;
    AppAlert.show(
      'Delete ' + cycle.label + '?',
      'This permanently removes the cycle and ' +
        count +
        (count === 1 ? ' payment' : ' payments') +
        '. You cannot undo this.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            if (!current()) return;
            saved.current = true;
            useZakatStore.getState().deleteCycle(key, uid);
            nav.goBack();
          },
        },
      ],
      { variant: 'destructive' },
    );
  }
  return (
    <Page
      title={title}
      hero={
        <>
          <Text style={z.kicker}>
            {cycle?.label ?? 'Separate records for each year'}
          </Text>
          <Text style={z.detail}>
            {cycle?.archived
              ? 'Restore to edit or record payments.'
              : cycle
              ? 'Change the target without changing past payments.'
              : 'This cycle will be selected when you save it.'}
          </Text>
        </>
      }
    >
      {cycle?.archived ? (
        <>
          <Heading>{formatInrPaise(cycle.totalZakatPaise)} target</Heading>
          <Label>
            {prettyDate(date)}
            {end ? ' – ' + prettyDate(end) : ''}
          </Label>
          {!!note && <Label muted>{note}</Label>}
        </>
      ) : (
        <>
          <Field
            label="Cycle name"
            value={label}
            maxLength={64}
            onChangeText={setLabel}
          />
          <Field
            label="Zakat target"
            money
            value={total}
            onChangeText={setTotal}
          />
          <Label muted>
            Enter the Zakat amount itself. You can leave it blank and use the
            calculator later.
          </Label>
          <DateField label="Start date" value={date} change={setDate} />
          <DateField
            label="End date (optional)"
            optional
            value={end}
            change={setEnd}
          />
          <Field
            label="Net wealth for reference (optional)"
            money
            value={wealth}
            onChangeText={setWealth}
          />
          <Label muted>
            Changing this reference does not recalculate the target.
          </Label>
          <Field
            label="Notes (optional)"
            value={note}
            onChangeText={setNote}
            placeholder="Add a reminder"
            maxLength={500}
            multiline
          />
          {!!error && <Label>{error}</Label>}
          <Button
            label={id ? 'Save changes' : 'Create cycle'}
            icon={id ? Pencil : Plus}
            onPress={save}
          />
        </>
      )}
      {cycle && (
        <>
          <Button
            soft
            icon={cycle.archived ? ArchiveRestore : Archive}
            label={cycle.archived ? 'Restore and select' : 'Archive cycle'}
            onPress={archive}
          />
          <Button danger icon={Trash2} label="Delete cycle" onPress={remove} />
        </>
      )}
    </Page>
  );
}
