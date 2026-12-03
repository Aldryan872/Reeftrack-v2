'use client';

import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ClipboardCheck } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Textarea, Label } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

const SUS_STATEMENTS = [
  '1. I think that I would like to use ReefTrack frequently for ACRPF operations.',
  '2. I found ReefTrack unnecessarily complex.',
  '3. I thought ReefTrack was easy to use.',
  '4. I think that I would need the support of a technical person to be able to use ReefTrack.',
  '5. I found the various functions in ReefTrack (Rule Engine, QR, GIS Map, Reports) were well integrated.',
  '6. I thought there was too much inconsistency in ReefTrack.',
  '7. I would imagine that most ACRPF / BFAR personnel would learn to use ReefTrack very quickly.',
  '8. I found ReefTrack very cumbersome to use.',
  '9. I felt very confident using ReefTrack.',
  '10. I needed to learn a lot of things before I could get going with ReefTrack.',
];

export function SusEvaluationModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [answers, setAnswers] = useState<number[]>(Array(10).fill(0));
  const [notes, setNotes] = useState('');
  const [submittedScore, setSubmittedScore] = useState<number | null>(null);

  const completedCount = answers.filter((a) => a >= 1 && a <= 5).length;

  const submitMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/evaluations/sus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers, qualitativeNotes: notes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to submit SUS survey');
      return data;
    },
    onSuccess: (data) => {
      setSubmittedScore(data.susScore);
      toast.success(`Thank you! SUS Evaluation recorded (Score: ${data.susScore}/100).`);
      queryClient.invalidateQueries({ queryKey: ['sus-evaluations'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setSubmittedScore(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-[#1d6f82]" />
            System Usability Scale (SUS) Evaluation — UAT Survey
          </DialogTitle>
          <DialogDescription>
            Standard 10-item Brooke (1996) usability questionnaire for DOrSU Capstone Chapter IV evaluation (Target Benchmark: ≥ 75 / 100). Rate each statement from 1 (Strongly Disagree) to 5 (Strongly Agree).
          </DialogDescription>
        </DialogHeader>

        {submittedScore !== null ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/30 p-6 text-center space-y-3">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            <div className="font-display text-lg font-extrabold">
              SUS Evaluation Recorded!
            </div>
            <div className="font-mono text-4xl font-extrabold text-[#1d6f82]">
              {submittedScore} <span className="text-base text-muted-foreground">/ 100</span>
            </div>
            <Badge variant={submittedScore >= 75 ? 'emerald' : 'amber'}>
              {submittedScore >= 75
                ? 'Exceeds Capstone Benchmark (>= 75)'
                : 'Below 75 Benchmark — Logged for Refinement'}
            </Badge>
            <div className="pt-2">
              <Button size="sm" onClick={() => onOpenChange(false)}>
                Close Survey
              </Button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                1 = Strongly Disagree · 3 = Neutral · 5 = Strongly Agree
              </span>
              <Badge variant={completedCount === 10 ? 'emerald' : 'teal'}>
                {completedCount} / 10 answered
              </Badge>
            </div>

            <div className="space-y-2.5 max-h-[45vh] overflow-y-auto pr-1">
              {SUS_STATEMENTS.map((stmt, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-border p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
                >
                  <p className="text-xs font-medium text-foreground leading-snug sm:max-w-[68%]">
                    {stmt}
                  </p>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {[1, 2, 3, 4, 5].map((rating) => {
                      const active = answers[idx] === rating;
                      return (
                        <button
                          key={rating}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => {
                              const next = [...prev];
                              next[idx] = rating;
                              return next;
                            })
                          }
                          className={`h-8 w-8 rounded-md border font-mono text-xs font-bold transition-all cursor-pointer ${
                            active
                              ? 'border-[#1d6f82] bg-[#1d6f82] text-white'
                              : 'border-border bg-background hover:bg-muted'
                          }`}
                        >
                          {rating}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1">
              <Label htmlFor="sus-notes">Qualitative Feedback / Recommendations (Optional)</Label>
              <Textarea
                id="sus-notes"
                placeholder="Share any usability notes for the DOrSU capstone team..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="min-h-[64px] text-xs"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={completedCount < 10 || submitMutation.isPending}
              >
                {submitMutation.isPending ? 'Computing SUS Score...' : 'Submit SUS Survey'}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
