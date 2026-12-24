import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { Calculator } from 'lucide-react-native';
import type { ToolsStackParamList } from '../../navigation/types';
import { AppAlert } from '../../components/organisms/AppAlert/AppAlert';
import {
  estimateZakat,
  suggestCycleName,
  parsePaise,
  paiseInput,
  formatInrPaise,
  localDate,
} from '../../features/zakat';
import { useZakatStore } from '../../store/zakatStore';
import {
  Page,
  Label,
  Heading,
  Choice,
  Field,
  Button,
  Money,
  z,
  useNav,
  useHomeTheme,
  Missing,
} from './zakat/ZakatUI';

const assets = [
  'Cash and savings',
  'Gold and silver value',
  'Business stock for sale',
  'Other eligible assets',
];
export function ZakatCalculatorScreen() {
  const nav = useNav();
  const { params } =
    useRoute<RouteProp<ToolsStackParamList, 'ZakatCalculator'>>();
  const id = params?.cycleId;
  const cycle = useZakatStore(s => (id ? s.cyclesById[id] : undefined));
  const original = useRef(cycle).current;
  const [itemise, setItemise] = useState(false);
  const [net, setNet] = useState(() =>
    original?.zakatableWealthPaise != null
      ? paiseInput(original.zakatableWealthPaise)
      : '',
  );
  const [entries, setEntries] = useState(() => assets.map(() => ''));
  const [debts, setDebts] = useState('');
  const [nisab, setNisab] = useState(() =>
    original?.nisabPaise ? paiseInput(original.nisabPaise) : '',
  );
  const [label, setLabel] = useState(() =>
    suggestCycleName(useZakatStore.getState().cyclesById),
  );
  const c = useHomeTheme();
  const saving = useRef(false);
  if (id && (!cycle || cycle.archived)) return <Missing title="Calculator" />;
  const raw = itemise ? entries : [net];
  const amounts = raw.map(x => (x.trim() ? parsePaise(x) : 0));
  const deductions = itemise && debts.trim() ? parsePaise(debts) : 0;
  const threshold = nisab.trim() ? parsePaise(nisab) : null;
  const invalid =
    amounts.includes(null) ||
    deductions === null ||
    (!!nisab.trim() && !threshold);
  const result =
    invalid || !raw.some(x => x.trim())
      ? null
      : estimateZakat(amounts as number[], deductions!, threshold);
  const canApply =
    result && (!itemise || threshold) && (!id ? label.trim() : true);
  function apply() {
    if (!result || !canApply || saving.current) return;
    const { net: wealth, due } = result;
    const target = cycle?.label ?? label.trim();
    AppAlert.show(
      cycle ? 'Update ' + target + '?' : 'Create ' + target + '?',
      (cycle
        ? 'Change the target from ' +
          formatInrPaise(cycle.totalZakatPaise) +
          ' to '
        : 'Set a target of ') +
        formatInrPaise(due) +
        ' on net wealth of ' +
        formatInrPaise(wealth) +
        '. ' +
        (cycle
          ? 'Existing payments stay in this cycle.'
          : 'This will become your selected cycle.'),
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: cycle ? 'Apply' : 'Create',
          onPress: () => {
            if (saving.current) return;
            const state = useZakatStore.getState();
            const patch = {
              totalZakatPaise: due,
              zakatableWealthPaise: wealth,
              nisabPaise: threshold,
              targetSet: true,
            };
            if (id) {
              if (
                state.cyclesById[id]?.updatedAtMs !== original?.updatedAtMs ||
                !original ||
                state.cyclesById[id]?.archived
              ) {
                AppAlert.show(
                  'Cycle changed',
                  'Reopen the calculator to see the latest amount.',
                );
                return;
              }
              state.updateCycle(id, patch);
              if (
                state.cyclesById[id] === useZakatStore.getState().cyclesById[id]
              ) {
                AppAlert.show(
                  'Check cycle details',
                  'Review this cycle’s dates before applying the estimate.',
                );
                return;
              }
            } else
              state.createCycle({
                label: target,
                startDateIso: localDate(),
                year: new Date().getFullYear(),
                ...patch,
              });
            saving.current = true;
            nav.goBack();
          },
        },
      ],
      { variant: 'info' },
    );
  }
  return (
    <Page
      title="Zakat calculator"
      hero={
        <View style={z.tight}>
          <Text style={z.kicker}>Estimated Zakat · 2.5%</Text>
          <Money hero amount={result?.due ?? null} />
          <Text style={z.detail}>
            {result
              ? result.below
                ? 'Below the entered nisab'
                : 'Net wealth · ' + formatInrPaise(result.net)
              : 'Enter your eligible wealth in rupees'}
          </Text>
        </View>
      }
    >
      <View style={z.choices}>
        <Choice
          label="Net wealth"
          selected={!itemise}
          onPress={() => setItemise(false)}
        />
        <Choice
          label="List assets"
          selected={itemise}
          onPress={() => setItemise(true)}
        />
      </View>
      <Label muted>
        For a lunar year. Check which assets and deductions qualify with a
        trusted scholar. Use values from your assessment date.
      </Label>
      {itemise ? (
        <>
          {assets.map((title, i) => (
            <Field
              key={title}
              label={title}
              money
              value={entries[i]}
              onChangeText={value =>
                setEntries(current =>
                  current.map((v, index) => (index === i ? value : v)),
                )
              }
            />
          ))}
          <Field
            label="Eligible deductions"
            money
            value={debts}
            onChangeText={setDebts}
          />
        </>
      ) : (
        <Field
          label="Net zakatable wealth"
          money
          value={net}
          onChangeText={setNet}
        />
      )}
      <View style={z.tight}>
        <Field
          label={itemise ? 'Nisab threshold' : 'Nisab threshold (optional)'}
          money
          value={nisab}
          onChangeText={setNisab}
        />
        <Label muted>
          Enter the rupee value of your chosen gold or silver threshold.
          {!itemise
            ? ' Leave blank only if you have already checked eligibility.'
            : ''}
        </Label>
      </View>
      {invalid && (
        <Label>
          Use positive rupee amounts with up to two decimal places. Nisab must
          be greater than zero.
        </Label>
      )}
      {!invalid && raw.some(x => x.trim()) && !result && (
        <Label>These amounts are too large to total safely.</Label>
      )}
      {itemise && result && !threshold && (
        <Label>Enter nisab to check the threshold before saving.</Label>
      )}
      {cycle ? (
        <Label>Applying to {cycle.label}</Label>
      ) : (
        <Field
          value={label}
          onChangeText={setLabel}
          label="New cycle name"
          maxLength={64}
        />
      )}
      <View style={[z.card, { backgroundColor: c.soft }]}>
        <Heading>{result?.below ? 'Below nisab' : 'Your estimate'}</Heading>
        {result && (
          <View style={z.line}>
            <Label>Net wealth</Label>
            <Money amount={result.net} />
          </View>
        )}
        <View style={z.line}>
          <Label>Estimated Zakat</Label>
          <Money amount={result?.due ?? null} />
        </View>
        <Label muted>
          Your net wealth, threshold and target are saved. Your individual asset
          entries stay on this screen.
        </Label>
      </View>
      <Button
        icon={Calculator}
        label={cycle ? 'Review new target' : 'Create cycle with estimate'}
        disabled={!canApply}
        onPress={apply}
      />
      <Button
        soft
        label="Clear amounts"
        onPress={() => {
          setNet('');
          setDebts('');
          setEntries(assets.map(() => ''));
          setNisab('');
        }}
      />
    </Page>
  );
}
