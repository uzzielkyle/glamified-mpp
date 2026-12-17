import { Show } from 'solid-js';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select';

export interface Option { value: string; label: string; hint?: string }

/** A solid-ui Select for a simple list of string options. */
export default function OptionSelect(props: {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  label: string;
  disabled?: boolean;
  class?: string;
}) {
  const selected = () => props.options.find(o => o.value === props.value) ?? props.options[0];
  return (
    <Select<Option>
      options={props.options}
      optionValue="value"
      optionTextValue="label"
      value={selected()}
      onChange={o => o && props.onChange(o.value)}
      disabled={props.disabled}
      class={props.class}
      itemComponent={p => (
        <SelectItem item={p.item}>
          <span class="flex items-baseline gap-2">
            {p.item.rawValue.label}
            <Show when={p.item.rawValue.hint}><span class="text-xs text-muted-foreground">{p.item.rawValue.hint}</span></Show>
          </span>
        </SelectItem>
      )}
    >
      <SelectTrigger aria-label={props.label} class="h-9 rounded-md bg-background">
        <SelectValue<Option> class="truncate">{s => s.selectedOption()?.label}</SelectValue>
      </SelectTrigger>
      <SelectContent class="max-h-72 overflow-y-auto" />
    </Select>
  );
}
