import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
} from 'react-native-reanimated';
import Svg, {
  Path,
  G,
  Circle,
  Defs,
  LinearGradient,
  Stop,
  RadialGradient,
  Ellipse,
} from 'react-native-svg';

import { JourneyContours } from './JourneyContours';
import { phase, ringPose } from './journeyMotion';

const skies = [
  'linear-gradient(to bottom, #103545, #367589 38%, #F6B58B 72%, #FFE5A9)',
  'linear-gradient(to bottom, #044838, #4A9582 41%, #D8DEAF 76%, #FFEBC1)',
  'linear-gradient(to bottom, #111C42, #393F78 43%, #A5789A 72%, #FFD098)',
  'linear-gradient(to bottom, #081932, #153C54 43%, #537F83 72%, #FCD790)',
];
const spark = 'M0 -5L1 -1L4 0L1 1L0 5L-1 1L-4 0L-1 -1Z';

function Spire({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Path fill="#0B4744" d="M-10 171L-7 58L-5 27H5L7 58L10 171Z" />
      <Path fill="#337267" d="M-7 171L-5 58L-3 27H0V171Z" />
      <Path
        fill="#F5D894"
        d="M-6 26Q-8 21 0 10Q8 21 6 26ZM-1 13V3H1V13ZM-4 45V34Q-2 29 0 34V45ZM2 45V34Q4 29 5 34V45Z"
      />
      <Path
        fill="#063736"
        d="M-8 26H8L5 30H-5ZM-10 46H10L6 54H-6ZM-11 83H11L7 90H-7Z"
      />
      <Path
        stroke="#F5D08C"
        strokeWidth="1.6"
        d="M-10 46H10M-11 83H11M-9 111H9"
      />
      <Circle cy="3" r="2" fill="#FFE791" />
    </G>
  );
}

const Sanctuary = memo(function SanctuaryView() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 255">
      <Defs>
        <LinearGradient id="jade" x1="0" x2="1" y1="0.15" y2="0.42">
          <Stop offset="0" stopColor="#EFBC76" />
          <Stop offset="0.25" stopColor="#509386" />
          <Stop offset="0.6" stopColor="#146059" />
          <Stop offset="1" stopColor="#053336" />
        </LinearGradient>
        <LinearGradient id="light" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFF2B6" />
          <Stop offset="1" stopColor="#E68F4D" />
        </LinearGradient>
      </Defs>
      <Spire x={55} y={39} scale={1.14} />
      <Spire x={301} y={19} scale={1.26} />
      <Spire x={103} y={90} scale={0.7} />
      <Spire x={256} y={90} scale={0.7} />
      <Path
        d="M20 238V187H70V161H116V129H244V161H289V187H340V238Z"
        fill="#104F48"
      />
      <Path
        d="M114 129C101 84 151 79 180 45C209 79 259 84 246 129Z"
        fill="url(#jade)"
      />
      <Path
        d="M180 45Q134 88 134 129M180 45Q157 87 164 129M180 45Q203 87 196 129M180 45Q226 88 226 129"
        fill="none"
        stroke="#FFDF9B"
        opacity="0.55"
        strokeWidth="1.1"
      />
      <Path
        d="M180 46V25M111 129H249M114 134H246M116 150H244"
        stroke="#FCD792"
        strokeWidth="2"
      />
      <Path fill="#FFE7A0" d="M182 11A9 9 0 1 0 190 22A8 8 0 0 1 182 11" />
      <Circle cx="180" cy="38" r="3" fill="#FFE7A0" />
      {[85, 275].map(x => (
        <G key={x} transform={`translate(${x} 162)`}>
          <Path
            d="M-32 0C-35 -23 -10 -23 0 -42C10 -23 35 -23 32 0Z"
            fill="url(#jade)"
          />
          <Path d="M-34 0H34M0 -42V-52" stroke="#FFDE8F" strokeWidth="2" />
        </G>
      ))}
      <Path d="M36 240V166H324V240" fill="#0A3938" />
      {Array.from({ length: 14 }, (_, i) => (
        <G key={i} transform={`translate(${48 + i * 20} 176)`}>
          <Path fill="url(#light)" d="M-6 38V8Q-6 4 0 0Q6 4 6 8V38Z" />
          <Path stroke="#995B41" d="M0 6V38M-5 12H5" />
        </G>
      ))}
      <Path
        d="M133 225V157L180 132L227 157V225"
        stroke="#FAD08B"
        strokeWidth="2"
        fill="#155D52"
      />
      <Path d="M144 225V162L180 142L216 162V225Z" fill="#073733" />
      <Path
        d="M154 225V187Q154 169 180 156Q206 169 206 187V225"
        fill="url(#light)"
      />
      <Path
        d="M162 225V189Q162 176 180 165Q198 176 198 189V225"
        fill="#854C36"
      />
      <Path d="M180 166V224M164 195H196" stroke="#FADA8A" strokeWidth="1.4" />
    </Svg>
  );
});

const Quran = memo(function QuranView() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 255">
      <Defs>
        <LinearGradient id="paper" x1="0" x2="1" y1="0" y2="0">
          <Stop offset="0" stopColor="#FFFADE" />
          <Stop offset="0.8" stopColor="#F7E6B5" />
          <Stop offset="1" stopColor="#D7AA72" />
        </LinearGradient>
        <LinearGradient id="wood" x1="0" x2="0" y1="0" y2="1">
          <Stop offset="0" stopColor="#D08847" />
          <Stop offset="1" stopColor="#6B3925" />
        </LinearGradient>
      </Defs>
      <Ellipse
        cx="180"
        cy="224"
        rx="117"
        ry="9"
        fill="#082C29"
        opacity="0.36"
      />
      {[false, true].map(flip => (
        <G
          key={String(flip)}
          transform={flip ? 'translate(360 0) scale(-1 1)' : 'translate(0 0)'}
        >
          <Path
            d="M64 128L276 212L266 225L54 143Z"
            stroke="#663725"
            strokeWidth="3"
            fill="url(#wood)"
          />
          <Path d="M60 137L263 217" stroke="#F2C785" strokeWidth="2" />
          <Path
            d="M45 41L176 99L180 172Q123 133 30 135Z"
            fill="#07403C"
            stroke="#DEAD59"
            strokeWidth="3"
          />
          <Path
            d="M49 31Q126 28 180 89V161Q127 117 40 123Z"
            fill="#E7C585"
            stroke="#9F763F"
            strokeWidth="2"
          />
          <Path
            d="M47 113Q111 103 175 151M46 118Q121 108 174 155"
            stroke="#B28446"
            fill="none"
          />
          <Path
            d="M55 20Q138 20 180 86V152Q130 101 45 108Z"
            fill="url(#paper)"
          />
          <Path
            d="M62 30Q126 33 172 88V136Q126 99 54 99Z"
            stroke="#AC8241"
            fill="none"
            strokeWidth="1.3"
          />
          {[43, 50, 57, 64, 71, 78, 85].map((v, i) => (
            <Path
              key={i}
              d={`M69 ${v} Q113 ${v + 4 - i} 161 ${v + 50 - i * 2}`}
              stroke="#866E4C"
              opacity="0.7"
              strokeWidth="1.7"
              strokeLinecap="round"
              fill="none"
            />
          ))}
        </G>
      ))}
      <Path
        d="M190 90Q209 68 228 62L235 65L231 151L221 145L212 156L218 72Z"
        fill="#A54F36"
      />
      <Path d="M216 140L230 134" stroke="#FADA8A" strokeWidth="2" />
    </Svg>
  );
});

const Compass = memo(function CompassView() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 255">
      <Defs>
        <LinearGradient id="brass" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FEF3BB" />
          <Stop offset="0.52" stopColor="#C1863F" />
          <Stop offset="0.85" stopColor="#FFE198" />
          <Stop offset="1" stopColor="#AB7339" />
        </LinearGradient>
        <LinearGradient id="face" x1="0" y1="0" x2="0.9" y2="1">
          <Stop offset="0" stopColor="#307269" />
          <Stop offset="1" stopColor="#062E30" />
        </LinearGradient>
      </Defs>
      <G transform="translate(180 133)">
        <Circle cy="6" r="107" fill="#744426" />
        <Circle r="108" fill="url(#brass)" />
        <Circle r="99" fill="url(#face)" />
        <Circle r="79" fill="none" stroke="#F3CB7A" opacity="0.65" />
        {Array.from({ length: 60 }, (_, i) => (
          <Path
            key={i}
            rotation={i * 6}
            d={i % 5 ? 'M0 -94V-89' : 'M0 -95V-84'}
            stroke="#FFE3A0"
            strokeWidth={i % 5 ? 1 : 2.8}
          />
        ))}
        {Array.from({ length: 8 }, (_, i) => (
          <Path
            key={i}
            rotation={i * 45}
            d="M0 -72L14 -14L0 0L-14 -14Z"
            fill="#B4DBC5"
            opacity="0.28"
          />
        ))}
        <G rotation={33}>
          <Path d="M0 -80L18 0H-18Z" fill="#FFE393" />
          <Path d="M0 -80L18 0H0Z" fill="#D69143" />
          <Path d="M0 80L18 0H-18Z" fill="#D3EADA" />
          <Path d="M0 80L18 0H0Z" fill="#76A89A" />
        </G>
        <Circle r="13" fill="url(#brass)" />
        <Circle r="6" fill="#0D3836" />
      </G>
    </Svg>
  );
});

const Tasbeeh = memo(function TasbeehView() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 255">
      <Defs>
        <RadialGradient id="pearl" cx="32%" cy="25%" rx="76%" ry="76%">
          <Stop offset="0" stopColor="#FFF6C0" />
          <Stop offset="0.27" stopColor="#68BBA1" />
          <Stop offset="0.72" stopColor="#16746B" />
          <Stop offset="1" stopColor="#063332" />
        </RadialGradient>
        <RadialGradient id="amber" cx="32%" cy="25%" rx="78%" ry="78%">
          <Stop offset="0" stopColor="#FFFDE5" />
          <Stop offset="0.44" stopColor="#FFDC86" />
          <Stop offset="1" stopColor="#AF572D" />
        </RadialGradient>
        <LinearGradient id="thread" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#9B4929" />
          <Stop offset="0.36" stopColor="#FFE395" />
          <Stop offset="1" stopColor="#D48B46" />
        </LinearGradient>
      </Defs>
      <G transform="translate(180 104)">
        <Circle
          r="93"
          stroke="#FFD880"
          strokeWidth="3.5"
          fill="#043632"
          fillOpacity="0.75"
        />
        <Circle
          r="77"
          stroke="#EBCD88"
          strokeWidth="1"
          opacity="0.65"
          fill="none"
        />
        {Array.from({ length: 12 }, (_, i) => (
          <Path
            key={i}
            rotation={30 * i}
            d="M0 -51L-12 -61L0 -75L12 -61ZM0 -51L16 -59L26 -51"
            stroke="#FBD991"
            opacity="0.55"
            strokeWidth="1.1"
            fill="none"
          />
        ))}
        {Array.from({ length: 33 }, (_, i) => (
          <G key={i} rotation={180 + (i * 360) / 33}>
            <Circle cy="-92" r="8.7" fill="#042527" />
            <Circle
              cy="-93"
              r="8.1"
              fill={i % 11 ? 'url(#pearl)' : 'url(#amber)'}
              stroke="#F2CA81"
              strokeWidth="0.75"
            />
            <Circle cx="-2.5" cy="-96" r="1.45" fill="#FFF3C2" opacity="0.9" />
          </G>
        ))}
      </G>
      <Path
        d="M176 204H184L187 212L184 217Q188 232 204 237Q191 247 170 243Q176 234 176 217L173 212Z"
        fill="url(#thread)"
        stroke="#EDBC70"
      />
      <Path
        d="M173 213H187M175 218H185M179 222Q180 235 176 243M182 222Q185 235 191 242"
        fill="none"
        stroke="#713F2C"
        strokeWidth="1.2"
      />
    </Svg>
  );
});

// The handle slips behind the dial before the crescent passes over its rim.
function CompassLoop({
  progress,
  artScale,
}: Pick<LayerProps, 'progress' | 'artScale'>) {
  const retract = useAnimatedStyle(() => ({
    transform: [{ translateY: 26 * artScale * phase(progress.value, 2, 2.3) }],
  }));
  const size = 32 * artScale;
  return (
    <Animated.View
      style={[
        s.loop,
        {
          width: size,
          height: size,
          marginLeft: -size / 2,
          marginTop: (18 - 127.5) * artScale - size / 2,
          borderRadius: size / 2,
          borderWidth: 6 * artScale,
        },
        retract,
      ]}
    />
  );
}

const scenes = [Sanctuary, Quran, Compass, Tasbeeh];
type LayerProps = {
  progress: SharedValue<number>;
  index: number;
  reduced: boolean;
  artScale: number;
};
function Illustration({ progress, index, reduced, artScale }: LayerProps) {
  const Graphic = scenes[index];
  const pose = useAnimatedStyle(() => {
    if (index >= 2 && progress.value >= 2) {
      const ring = ringPose(progress.value, index === 3, artScale);
      return {
        opacity: ring.opacity,
        transform: reduced
          ? []
          : [{ translateY: ring.translateY }, { scale: ring.scale }],
      };
    }
    const delta = Math.min(1, Math.max(-1, index - progress.value));
    const distance = Math.abs(delta);
    return {
      opacity: 1 - phase(distance, 0.04, 0.52),
      transform: reduced
        ? []
        : [
            { scale: 1 - distance * 0.14 },
            {
              rotate: delta * (index === 2 ? 38 : 0) + 'deg',
            },
          ],
    };
  });
  return (
    <Animated.View
      renderToHardwareTextureAndroid
      style={[StyleSheet.absoluteFill, pose]}
    >
      {index === 2 && <CompassLoop progress={progress} artScale={artScale} />}
      <Graphic />
    </Animated.View>
  );
}
const Horizon = memo(function HorizonView() {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 400 450"
      preserveAspectRatio="none"
    >
      <Defs>
        <RadialGradient id="glow" cx="0.5" cy="0.5" rx="0.5" ry="0.5">
          <Stop offset="0" stopColor="#FFE4AA" stopOpacity="0.68" />
          <Stop offset="1" stopColor="#FFE4AA" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Circle cx="200" cy="285" r="180" fill="url(#glow)" />
      <Path
        d="M0 270L29 266L56 279L81 276L109 291L141 285L211 314L248 283L282 289L307 268L343 261L369 248L400 254V450H0Z"
        fill="#42697A"
        opacity="0.46"
      />
      <Path
        d="M0 289Q43 272 106 311T208 330Q244 332 295 298T400 280V450H0Z"
        fill="#467D78"
      />
      <Path
        d="M0 322Q76 305 155 365T270 348Q348 300 400 312V450H0Z"
        fill="#155953"
      />
    </Svg>
  );
});

const Garden = memo(function GardenView() {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 400 142"
      preserveAspectRatio="none"
    >
      {[8, 36, 58, 83, 314, 342, 368, 388].map((x, i) => (
        <Path
          key={x}
          transform={`translate(${x} 108) scale(${
            [1.3, 0.94, 0.65, 0.48, 0.51, 0.76, 1, 1.48][i]
          })`}
          d="M-2 0V-12Q-23 -8 -11 -46Q-10 -63 0 -76Q10 -63 11 -46Q23 -8 2 -12V0Z"
          fill={i % 2 ? '#114A40' : '#1D6050'}
        />
      ))}
      <Path
        d="M0 50Q22 37 59 72Q101 64 148 102Q240 106 295 85Q325 67 348 75Q366 44 400 49V142H0Z"
        fill="#0A413C"
      />
      <Path
        d="M0 72Q24 75 61 95Q107 86 143 110Q241 124 299 99Q348 93 400 74V142H0Z"
        fill="#062F30"
      />
      {[0, 1].map(side => (
        <G
          key={side}
          transform={side ? 'translate(400 0) scale(-1 1)' : 'translate(0 0)'}
        >
          {Array.from({ length: 16 }, (_, i) => (
            <G
              key={i}
              transform={`translate(${i * 8} ${
                77 + i * 2.4 - ((i * 23) % 28)
              }) rotate(${i % 2 ? 20 : -24})`}
            >
              <Path
                d="M0 42V0M0 21Q-14 17 -12 8Q-4 9 0 21M0 31Q0 20 13 19Q11 28 0 31"
                stroke="#6D9A72"
                strokeWidth="1.2"
                fill="#387662"
              />
              <Circle
                r={i % 3 ? 2.5 : 4}
                fill={i % 3 ? '#FFDC87' : '#E88C62'}
              />
            </G>
          ))}
        </G>
      ))}
    </Svg>
  );
});

export const JourneyArt = memo(function JourneyArtView({
  progress,
  exit,
  reveal,
  artScale,
}: {
  artScale: number;
  progress: SharedValue<number>;
  exit: SharedValue<number>;
  reveal: boolean;
}) {
  const reduced = useReducedMotion();
  const second = useAnimatedStyle(() => ({
    opacity: phase(progress.value, 0, 1),
  }));
  const third = useAnimatedStyle(() => ({
    opacity: phase(progress.value, 1, 2),
  }));
  const fourth = useAnimatedStyle(() => ({
    opacity: phase(progress.value, 2, 3),
  }));
  const hills = useAnimatedStyle(() => ({
    opacity: reveal ? 1 - phase(exit.value, 0.22, 0.61) : 1,
    transform: [{ translateX: reduced ? 0 : -14 * progress.value }],
  }));
  const foreground = useAnimatedStyle(() => ({
    opacity: reveal ? 1 - phase(exit.value, 0.18, 0.51) : 1,
    transform: reduced ? [] : [{ translateX: -20 * progress.value }],
  }));
  const artwork = useAnimatedStyle(() => {
    const t = reveal ? phase(exit.value, 0, 0.45) : 0;
    return { opacity: 1 - t, transform: [{ scale: 1 + t * 0.22 }] };
  });
  return (
    <View
      style={[s.scene, { backgroundImage: skies[0] }]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundImage: skies[1] }, second]}
      />
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundImage: skies[2] }, third]}
      />
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundImage: skies[3] }, fourth]}
      />
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 400 450"
        preserveAspectRatio="none"
      >
        {Array.from({ length: 63 }, (_, i) => (
          <Path
            key={i}
            transform={`translate(${(i * 71) % 400} ${
              89 + ((i * 53) % 217)
            }) scale(${i % 7 === 0 ? 1 : 0.22 + (i % 3) * 0.12})`}
            d={spark}
            fill="#FFF0BA"
            opacity={i % 3 === 0 ? 1 : 0.58}
          />
        ))}
        <Path
          d="M9 227Q36 218 50 222Q66 203 82 220L145 229ZM257 184Q293 178 313 179Q343 154 359 172Q388 173 400 177V185Z"
          fill="#FFEDD3"
          opacity="0.26"
        />
      </Svg>
      <Animated.View style={[s.hills, hills]}>
        <Horizon />
      </Animated.View>
      <Animated.View style={[s.art, artwork]}>
        {!reduced && <JourneyContours progress={progress} />}
        {scenes.map((_, index) => (
          <Illustration
            key={index}
            artScale={artScale}
            index={index}
            reduced={reduced}
            progress={progress}
          />
        ))}
      </Animated.View>
      <Animated.View style={[s.garden, foreground]}>
        <Garden />
      </Animated.View>
    </View>
  );
});
const s = StyleSheet.create({
  scene: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    alignItems: 'center',
  },
  loop: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    borderColor: '#FBD991',
  },
  art: {
    position: 'absolute',
    height: '59%',
    width: '97%',
    maxWidth: 540,
    bottom: '6%',
  },
  garden: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: -60,
    height: '32%',
  },
  hills: { position: 'absolute', top: 0, bottom: 0, left: 0, right: -50 },
});
