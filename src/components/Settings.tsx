import { createEffect, createSignal, onCleanup, onMount, Show } from 'solid-js';
import { ChevronDown, Play } from 'lucide-solid';
import * as store from '~/lib/store';
import * as voice from '~/lib/speech';
import { SECTIONS } from '~/lib/questions';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/components/ui/collapsible';
import { Separator } from '~/components/ui/separator';
import { Slider, SliderFill, SliderThumb, SliderTrack } from '~/components/ui/slider';
import { Switch, SwitchControl, SwitchLabel, SwitchThumb } from '~/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import OptionSelect from './OptionSelect';
import type { Phase } from './Practice';

const S = store.settings;
const motionOK = 'DeviceMotionEvent' in window && matchMedia('(pointer: coarse)').matches;

const RESEARCH = [
  { value: '0', label: 'None' }, { value: '60', label: '1 min' }, { value: '120', label: '2 min' },
  { value: '180', label: '3 min' }, { value: '300', label: '5 min' },
];
const ANSWER = [
  { value: '30', label: '30 sec' }, { value: '45', label: '45 sec' }, { value: '60', label: '1 min' }, { value: '90', label: '1½ min' },
];
const SECTION_OPTIONS = [{ value: 'all', label: 'All sections' }, ...SECTIONS.map(s => ({ value: s, label: s }))];

function Toggle(props: { label: string; description?: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <Switch class="flex items-center justify-between gap-4 py-1" checked={props.checked} disabled={props.disabled} onChange={props.onChange}>
      <div class="grid gap-0.5">
        <SwitchLabel class="text-sm font-medium">{props.label}</SwitchLabel>
        <Show when={props.description}><span class="text-xs text-muted-foreground">{props.description}</span></Show>
      </div>
      <SwitchControl><SwitchThumb /></SwitchControl>
    </Switch>
  );
}

const FieldLabel = (p: { children: string }) => <span class="text-sm font-medium">{p.children}</span>;

export default function Settings(props: {
  phase: Phase;
  notify: (s: string, kind?: 'info' | 'error') => void;
  onPoolChange: () => void;
  onVoice: (v: SpeechSynthesisVoice | null) => void;
}) {
  const [voices, setVoices] = createSignal<SpeechSynthesisVoice[]>([]);
  const [loaded, setLoaded] = createSignal(false);
  const [voiceOpen, setVoiceOpen] = createSignal(false);
  const locked = () => props.phase !== 'ready';
  const chosen = () => voices().find(v => v.voiceURI === S.voice) ?? voices()[0] ?? null;

  onMount(() => {
    const refresh = () => setVoices(voice.englishVoices());
    voice.voicesReady().then(() => { refresh(); setLoaded(true); });
    window.speechSynthesis?.addEventListener('voiceschanged', refresh);
    onCleanup(() => window.speechSynthesis?.removeEventListener('voiceschanged', refresh));
  });
  createEffect(() => props.onVoice(chosen()));

  const voiceSummary = () => !voice.supported ? 'Not supported' : voices().length ? voice.voiceLabel(chosen()) : loaded() ? 'None installed' : 'Loading…';
  const voiceHint = () => !voice.supported
    ? 'This browser can’t read aloud. Use Chrome, Edge or Safari.'
    : loaded() && !voices().length ? 'This device has no English voice installed.'
    : voices().length && !voice.isGoodVoice(chosen()) ? 'This voice may sound robotic. Chrome’s natural Google voices appear when you’re online.'
    : '';
  const voiceOptions = () => [
    { value: 'auto', label: 'Best available' },
    ...voices().map(v => ({ value: v.voiceURI, label: voice.voiceLabel(v), hint: v.lang })),
  ];
  const rateLabel = () => Math.abs(S.rate - 1) < 0.01 ? 'Normal' : `${S.rate.toFixed(2)}×`;

  async function testVoice() {
    const r = await voice.speak('Good evening, Jaja. Here is your question. What makes a person memorable after she leaves the stage?', { voice: chosen(), rate: S.rate });
    if (r !== 'done' && r !== 'cancelled') props.notify(r, 'error');
  }

  async function setShake(on: boolean) {
    if (!on) { store.setSetting('shake', false); return; }
    try {
      const DME = DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> };
      if (typeof DME.requestPermission === 'function' && await DME.requestPermission() !== 'granted') throw new Error();
      store.setSetting('shake', true);
      props.notify('Give your phone a little shake to draw.');
    } catch {
      props.notify('Motion access isn’t available. Tap the bowl instead.', 'error');
    }
  }

  return (
    <Card class="rounded-xl lg:sticky lg:top-24">
      <CardHeader class="pb-4">
        <CardTitle class="font-serif text-xl font-medium">Practice settings</CardTitle>
        <CardDescription>Saved on this device.</CardDescription>
      </CardHeader>
      <CardContent class="grid gap-5">
        <div class="grid gap-2">
          <FieldLabel>Question section</FieldLabel>
          <OptionSelect options={SECTION_OPTIONS} value={S.section} disabled={locked()} label="Question section"
            onChange={v => { store.setSetting('section', v); props.onPoolChange(); }} />
        </div>

        <div class="grid gap-2">
          <FieldLabel>How the question arrives</FieldLabel>
          <ToggleGroup class="grid grid-cols-2 rounded-md border bg-muted/50 p-1" value={S.mode}
            onChange={v => v && store.setSetting('mode', v as 'read' | 'listen')}>
            <ToggleGroupItem value="read" class="h-8 data-[pressed]:bg-background data-[pressed]:text-foreground data-[pressed]:shadow-sm">Read it</ToggleGroupItem>
            <ToggleGroupItem value="listen" class="h-8 data-[pressed]:bg-background data-[pressed]:text-foreground data-[pressed]:shadow-sm">Hear it</ToggleGroupItem>
          </ToggleGroup>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="grid gap-2">
            <FieldLabel>Research</FieldLabel>
            <OptionSelect options={RESEARCH} value={String(S.research)} disabled={locked()} label="Research time"
              onChange={v => store.setSetting('research', Number(v))} />
          </div>
          <div class="grid gap-2">
            <FieldLabel>Answer</FieldLabel>
            <OptionSelect options={ANSWER} value={String(S.answer)} disabled={locked()} label="Answer time"
              onChange={v => store.setSetting('answer', Number(v))} />
          </div>
        </div>

        <Separator />

        <Collapsible open={voiceOpen()} onOpenChange={setVoiceOpen}>
          <CollapsibleTrigger class="flex w-full items-center justify-between gap-3 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span class="text-sm font-medium">Voice</span>
            <span class="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
              <span class="truncate">{voiceSummary()}</span>
              <ChevronDown class="size-4 shrink-0 transition-transform" classList={{ 'rotate-180': voiceOpen() }} />
            </span>
          </CollapsibleTrigger>
          <CollapsibleContent class="grid gap-4 pt-4">
            <OptionSelect options={voiceOptions()} value={voices().some(v => v.voiceURI === S.voice) ? S.voice : 'auto'} label="Reader voice"
              disabled={!voices().length} onChange={v => store.setSetting('voice', v === 'auto' ? '' : v)} />
            <Slider minValue={0.8} maxValue={1.15} step={0.05} value={[S.rate]} onChange={v => store.setSetting('rate', v[0])} class="gap-3" getValueLabel={() => rateLabel()}>
              <div class="flex w-full justify-between text-sm">
                <span class="font-medium">Speed</span>
                <span class="text-muted-foreground tabular-nums">{rateLabel()}</span>
              </div>
              <SliderTrack><SliderFill /><SliderThumb /></SliderTrack>
            </Slider>
            <Toggle label="Read it twice" description="Like a host repeating the question." checked={S.repeat} onChange={v => store.setSetting('repeat', v)} />
            <Button variant="outline" size="sm" class="justify-self-start rounded-full" disabled={!voice.supported || !voices().length} onClick={testVoice}>
              <Play /> Test voice
            </Button>
            <Show when={voiceHint()}><p class="text-xs text-muted-foreground">{voiceHint()}</p></Show>
          </CollapsibleContent>
        </Collapsible>

        <Separator />

        <div class="grid gap-3">
          <Toggle label="Keyword cues" description="Hints shown under the question." checked={S.keywords} onChange={v => store.setSetting('keywords', v)} />
          <Toggle label="Record my answers" description="Saved to History on this device." checked={S.record}
            disabled={!['ready', 'prep'].includes(props.phase)} onChange={v => store.setSetting('record', v)} />
          <Show when={motionOK}>
            <Toggle label="Shake to draw" checked={S.shake} onChange={setShake} />
          </Show>
        </div>

        <Show when={!store.storageOK}>
          <p class="text-xs text-destructive">This browser isn’t saving changes, so they’ll last for this visit only.</p>
        </Show>
      </CardContent>
    </Card>
  );
}
