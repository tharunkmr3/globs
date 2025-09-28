"use client";

import { Slider } from "@ark-ui/react/slider";
import { useMemo } from "react";

type Props = {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  palette: string[];
  id?: string;
};

export default function ColorStopsSlider({
  value,
  onChange,
  min = 3,
  max = 8,
  step = 1,
  palette,
  id,
}: Props) {
  const markers = useMemo(() => {
    const values: number[] = [];
    for (let v = min; v <= max; v += step) values.push(v);
    return values;
  }, [min, max, step]);

  return (
    <Slider.Root
      id={id}
      min={min}
      max={max}
      step={step}
      value={[value]}
      onValueChange={(e) => onChange(e.value[0] ?? value)}
      className="relative"
    >
      <Slider.Control className="relative flex items-center h-5">
        <Slider.Track className="relative flex-1 h-2 rounded-full overflow-hidden bg-[#1c1c24]">
          <Slider.Range className="absolute h-full bg-white/30 rounded-full" />
          <Slider.MarkerGroup className="absolute inset-0">
            {markers.map((m) => (
              <Slider.Marker
                key={m}
                value={m}
                className="absolute top-[0.8px] -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-white/70 shadow"
              />
            ))}
          </Slider.MarkerGroup>
        </Slider.Track>
        <Slider.Thumb
          index={0}
          className="relative size-3 bg-white/95 border border-white/30 rounded-full shadow-sm outline-none focus:ring-2 focus:ring-white/30 focus:ring-offset-2 focus:ring-offset-transparent z-10"
        >
          <Slider.HiddenInput />
        </Slider.Thumb>
      </Slider.Control>
    </Slider.Root>
  );
}
