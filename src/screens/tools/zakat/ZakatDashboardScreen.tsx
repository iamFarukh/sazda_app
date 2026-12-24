import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { AppAlert } from '../../../components/organisms/AppAlert/AppAlert';
import { memo, useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  Calculator,
  ChartNoAxesColumn,
  History,
  Layers,
  Plus,
  ChevronDown,
  PencilLine,
  CircleHelp,
} from 'lucide-react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Stop,
} from 'react-native-svg';
import { useAuthStore } from '../../../store/authStore';
import {
  pullAndMergeZakat,
  setZakatSyncUser,
} from '../../../services/firebase/zakatCloudSync';
import {
  formatInrPaise,
  prettyDate,
  hasZakatTarget,
} from '../../../features/zakat';
import { MotionPressable } from '../../../components/atoms/MotionPressable';
import {
  Page,
  Button,
  Heading,
  Label,
  LinkRow,
  PaymentRow,
  Money,
  Meter,
  useNav,
  useLedger,
  z,
  sky,
} from './ZakatUI';

const Illustration = memo(function Coins() {
  return (
    <Svg width={122} height={124} viewBox="0 0 144 146">
      <Defs>
        <LinearGradient id="brass" x1="0%" y1="0%" x2="85%" y2="90%">
          <Stop stopColor="#FFF2C7" />
          <Stop offset="0.55" stopColor="#FAC36B" />
          <Stop offset="1" stopColor="#BD7835" />
        </LinearGradient>
        <LinearGradient id="shade" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop stopColor="#296968" />
          <Stop offset="1" stopColor="#08313A" />
        </LinearGradient>
      </Defs>
      <Path
        d="M12 125V66Q12 42 43 26Q62 16 72 3Q82 16 101 26Q132 42 132 66V125"
        stroke="#D4B276"
        strokeWidth={1.4}
        fill="none"
      />
      <Path
        d="M18 126V66Q18 45 45 31Q62 23 72 12Q82 23 99 31Q126 45 126 66V126"
        fill="url(#shade)"
        strokeDasharray="1 4"
        stroke="#FFDC95"
      />
      <Path
        d="M35 52l2 6 5 2-5 2-2 6-2-6-5-2 5-2ZM107 43l2 6 5 2-5 2-2 6-2-6-5-2 5-2ZM63 28l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"
        fill="#FFE0A0"
      />
      <Path
        d="M20 113Q-3 86 6 75Q35 87 36 116ZM116 120Q109 85 141 71Q141 103 116 120"
        fill="#4F9881"
      />
      <Path
        d="M13 116Q42 149 130 127Q143 124 126 117Q70 107 13 116"
        fill="#031C26"
      />
      <Path
        d="M34 97h72v28H34ZM21 110H65V130H21Z"
        fill="url(#brass)"
        stroke="#EAA853"
        strokeWidth={2}
      />
      <Path
        d="M34 104H105M34 111H105M34 118H105M21 117H65M21 124H65"
        stroke="#965123"
        strokeWidth={2}
      />
      <Circle
        cx={73}
        cy={78}
        r={33}
        fill="url(#brass)"
        stroke="#FFF0B2"
        strokeWidth={2}
      />
      <Circle
        cx={73}
        cy={78}
        r={27}
        fill="none"
        stroke="#B97430"
        strokeWidth={1.5}
      />
      <Path
        d="M73 56L80 62H89V71L95 78L89 85V94H80L73 100L66 94H57V85L51 78L57 71V62H66Z"
        fill="#9A5525"
      />
      <Path
        d="M73 63L77 74L87 78L77 82L73 93L69 82L59 78L69 74Z"
        fill="#FFE3A5"
      />
      <Circle
        cx={109}
        cy={111}
        r={21}
        fill="url(#brass)"
        stroke="#FFDB9A"
        strokeWidth={2}
      />
      <Circle cx={109} cy={111} r={16} stroke="#AD672B" fill="none" />
      <Path
        d="M109 100L112 108L120 111L112 114L109 122L106 114L98 111L106 108Z"
        fill="#A15F2C"
      />
    </Svg>
  );
});

export function ZakatDashboardScreen() {
  const nav = useNav();
  const { cycle, payments, balance } = useLedger();
  const reduced = useReducedMotion();
  const [settled, setSettled] = useState(reduced);
  useEffect(() => {
    if (reduced) return;
    const fallback = setTimeout(() => setSettled(true), 450);
    const off = nav.addListener('transitionEnd', ({ data }) => {
      if (!data.closing) {
        clearTimeout(fallback);
        setSettled(true);
      }
    });
    return () => {
      off();
      clearTimeout(fallback);
    };
  }, [nav, reduced]);
  const uid = useAuthStore(s => s.firebaseUser?.uid ?? null);
  const { width, fontScale } = useWindowDimensions();
  useFocusEffect(
    useCallback(() => {
      setZakatSyncUser(uid);
      if (!uid || !settled) return;
      const task = requestIdleCallback(
        () => {
          pullAndMergeZakat(uid);
        },
        { timeout: 1200 },
      );
      return () => cancelIdleCallback(task);
    }, [uid, settled]),
  );
  const manage = () => nav.navigate('ZakatCycleManage');
  const params = { cycleId: cycle?.id };
  const calculator = () => nav.navigate('ZakatCalculator', params);
  const edit = () => nav.navigate('ZakatCycleEdit', params);
  const add = () => nav.navigate('ZakatAddPayment', params);
  const history = () => nav.navigate('ZakatPaymentHistory', params);
  const hasTarget = cycle && hasZakatTarget(cycle);
  const due = !!balance?.remainingPaise;
  const extra = !!balance?.overpayPaise;
  const value =
    balance &&
    (extra
      ? balance.overpayPaise
      : hasTarget
      ? balance.remainingPaise
      : balance.paidPaise);
  const showArt = width / fontScale >= 345 && (!value || value < 1e9);
  return (
    <Page
      title="Zakat"
      action={
        <MotionPressable
          accessibilityLabel="How Zakat tracking works"
          style={z.hit}
          onPress={() =>
            AppAlert.show(
              'Tracking Zakat',
              'Choose a cycle for each assessment. Enter your target or estimate it in the calculator. Record payments you have already made.\n\nExtra payments stay in that cycle. You can review archived cycles in Manage cycles.',
              undefined,
              { variant: 'info' },
            )
          }
        >
          <CircleHelp size={22} color={sky.accent} />
        </MotionPressable>
      }
      hero={
        <>
          {cycle && (
            <MotionPressable
              style={s.switch}
              onPress={manage}
              accessibilityLabel={'Switch cycle, ' + cycle.label}
            >
              <Text style={z.kicker}>{cycle.label}</Text>
              <ChevronDown color={sky.accent} size={18} />
            </MotionPressable>
          )}
          <View style={s.lead}>
            <View style={[z.flex, z.tight]}>
              {cycle && balance ? (
                <>
                  <Text style={z.detail}>
                    {extra
                      ? 'Above target'
                      : !hasTarget
                      ? 'Paid so far'
                      : due
                      ? 'Left to pay'
                      : 'Remaining'}
                  </Text>
                  <Money hero amount={value} />
                  <Text style={z.kicker}>
                    {!hasTarget
                      ? 'Set a target to track your balance'
                      : extra
                      ? 'Above your recorded amount'
                      : due
                      ? Math.floor(balance.progress01 * 100) + '% paid'
                      : balance.totalPaise
                      ? 'Paid in full'
                      : 'No amount due'}
                  </Text>
                </>
              ) : (
                <>
                  <Text style={z.title}>Start your Zakat</Text>
                  <Text style={z.detail}>
                    Set an amount and keep each year’s payments together.
                  </Text>
                </>
              )}
            </View>
            {showArt && (
              <View style={s.art} pointerEvents="none">
                {settled && (
                  <Animated.View
                    entering={reduced ? undefined : FadeIn.duration(190)}
                  >
                    <Illustration />
                  </Animated.View>
                )}
              </View>
            )}
          </View>
          {balance && hasTarget && (
            <>
              {balance.totalPaise > 0 && (
                <Meter dark fraction={balance.progress01} />
              )}
              <View style={z.line}>
                <Text style={z.detail}>
                  Paid {formatInrPaise(balance.paidPaise)}
                </Text>
                <Text style={z.detail}>
                  Target {formatInrPaise(balance.totalPaise)}
                </Text>
              </View>
            </>
          )}
        </>
      }
    >
      <Button
        label={
          cycle && (hasTarget || payments.length)
            ? 'Record payment'
            : 'Calculate Zakat'
        }
        icon={cycle && (hasTarget || payments.length) ? Plus : Calculator}
        onPress={cycle && (hasTarget || payments.length) ? add : calculator}
      />
      <View>
        {cycle && (hasTarget || payments.length > 0) ? (
          <LinkRow
            title="Calculator"
            detail="Review your wealth and estimate"
            onPress={calculator}
            icon={Calculator}
            gold
          />
        ) : null}
        <LinkRow
          title={cycle ? 'Cycle details' : 'Enter an amount manually'}
          detail={
            cycle
              ? 'Started ' +
                prettyDate(cycle.startDateIso) +
                ' · Edit amount or dates'
              : 'Create a cycle with your own target'
          }
          icon={PencilLine}
          onPress={edit}
        />
        {cycle && !hasTarget && !payments.length && (
          <LinkRow
            title="Record a payment"
            detail="You can set a target later"
            icon={Plus}
            onPress={add}
          />
        )}
        {cycle && (
          <>
            <LinkRow
              title="Payment history"
              detail={
                payments.length === 1
                  ? '1 payment'
                  : payments.length + ' payments'
              }
              icon={History}
              onPress={history}
            />
            <LinkRow
              title="Insights"
              detail="By category and month"
              icon={ChartNoAxesColumn}
              onPress={() => nav.navigate('ZakatInsights', params)}
            />
          </>
        )}
        <LinkRow
          title="Manage cycles"
          detail="Switch, create or review archived cycles"
          icon={Layers}
          onPress={manage}
        />
      </View>
      {!!payments.length && (
        <View>
          <Heading>Recent payments</Heading>
          {payments.slice(0, 3).map(payment => (
            <PaymentRow key={payment.id} payment={payment} />
          ))}
        </View>
      )}
      <Label muted>
        Payments are records only. Sazda does not transfer money.
      </Label>
    </Page>
  );
}
const s = StyleSheet.create({
  art: { width: 122, height: 124 },
  switch: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 24,
    minHeight: 44,
    gap: 9,
    paddingHorizontal: 15,
    backgroundColor: sky.surface,
    borderColor: sky.line,
    borderWidth: 1,
  },
  lead: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 116 },
});
