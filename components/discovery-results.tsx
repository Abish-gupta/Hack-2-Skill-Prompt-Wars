"use client";

import * as React from "react";
import { Clock, Lightbulb, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StoryPanel } from "@/components/story-panel";
import { SECTIONS, type DiscoveryResult, type Place } from "@/lib/types";

function PlaceCard({ place, destination }: { place: Place; destination: string }) {
  return (
    <Card className="flex flex-col transition-all hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-md">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-lg font-semibold leading-tight text-foreground">
            {place.name}
          </h3>
          {place.category ? <Badge variant="primary">{place.category}</Badge> : null}
        </div>
        {place.tagline ? (
          <p className="text-sm font-medium text-accent">{place.tagline}</p>
        ) : null}
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-4">
        <p className="text-sm leading-6 text-muted-foreground">{place.description}</p>

        <div className="mt-auto flex flex-col gap-3">
          {place.bestTime ? (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="size-3.5 text-primary/70" />
              <span className="font-medium text-foreground/80">Best time</span>
              {place.bestTime}
            </div>
          ) : null}

          {place.insiderTip ? (
            <div className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2.5 text-xs leading-5 text-muted-foreground">
              <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-accent" />
              <span>{place.insiderTip}</span>
            </div>
          ) : null}

          <div className="flex items-center justify-between border-t border-border pt-3">
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="size-3.5" />
              {destination}
            </span>
            <StoryPanel place={place} destination={destination} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function DiscoveryResults({ result }: { result: DiscoveryResult }) {
  const sections = SECTIONS.filter((s) => (result[s.key]?.length ?? 0) > 0);
  const [active, setActive] = React.useState(sections[0]?.key ?? "attractions");

  return (
    <section className="mx-auto w-full max-w-5xl px-5 pb-24">
      <div className="rise-in mb-8">
        <p className="text-xs font-medium uppercase tracking-wider text-primary">Your guide to</p>
        <h2 className="mt-1 font-display text-3xl font-semibold text-foreground sm:text-4xl">
          {result.destination}
        </h2>
        {result.summary ? (
          <p className="mt-3 max-w-2xl text-[15px] leading-7 text-muted-foreground">
            {result.summary}
          </p>
        ) : null}
      </div>

      <Tabs value={active} onValueChange={(v) => setActive(v as typeof active)}>
        <TabsList>
          {sections.map((s) => (
            <TabsTrigger key={s.key} value={s.key}>
              {s.label}
              <span className="ml-1.5 rounded-full bg-muted px-1.5 text-[11px] text-muted-foreground">
                {result[s.key].length}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>

        {sections.map((s) => (
          <TabsContent key={s.key} value={s.key}>
            <p className="mb-5 text-sm text-muted-foreground">{s.blurb}</p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {result[s.key].map((place, i) => (
                <PlaceCard key={`${place.name}-${i}`} place={place} destination={result.destination} />
              ))}
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </section>
  );
}
