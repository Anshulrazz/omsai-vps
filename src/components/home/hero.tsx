"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, CheckCircle2, Cpu, Laptop, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Hero({ title, description }: { title: string; description: string }) {
  const reduce = useReducedMotion();

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-white via-surface to-navy-50/40 pt-10 pb-16 sm:pt-14 sm:pb-24 lg:pt-20">
      <div className="bg-grid pointer-events-none absolute inset-0 opacity-70" />
      <div className="pointer-events-none absolute -top-28 right-0 size-[520px] rounded-full bg-royal-100/70 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 -left-24 size-[380px] rounded-full bg-saffron-100/60 blur-3xl" />

      <div className="container-page relative grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
        <motion.div
          className="lg:col-span-6"
          initial={reduce ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-saffron-300 bg-saffron-50 px-3.5 py-1.5 font-heading text-xs font-bold tracking-[0.14em] text-saffron-700 uppercase shadow-xs">
            <span className="size-2 rounded-full bg-saffron-500" aria-hidden />
            ESTABLISHED IN 2013
          </span>

          <h1 className="mt-5 text-[34px] leading-[1.12] font-extrabold tracking-tight text-navy-900 sm:text-5xl lg:text-[52px]">
            {title}
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-[17px]">{description}</p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button asChild variant="accent" size="lg" className="w-full sm:w-auto">
              <Link href="/courses">
                Explore Our Courses <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
              <Link href="/contact">Contact Us</Link>
            </Button>
          </div>

          <ul className="mt-8 grid gap-3 border-t border-navy-100 pt-6 sm:grid-cols-3">
            {[
              "Established in 2013",
              "Practical Computer Training",
              "Affordable Course Fees",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2 text-sm font-medium text-navy-800">
                <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </motion.div>

        <motion.div
          className="relative lg:col-span-6"
          initial={reduce ? false : { opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.65, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="relative rounded-3xl border border-navy-100 bg-white p-2.5 shadow-lift sm:p-3.5">
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-navy-900">
              <Image
                src="/images/stock/hero-computer-lab.jpg"
                alt="Students learning computers in a modern computer laboratory with instructor guidance"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy-950/35 via-transparent to-transparent" />
            </div>

            {/* Floating visual cards */}
            <div className="animate-float absolute -top-4 -left-2 hidden items-center gap-2.5 rounded-2xl border border-navy-100 bg-white/95 px-4 py-2.5 shadow-lift backdrop-blur sm:flex lg:-left-6">
              <span className="grid size-9 place-items-center rounded-xl bg-royal-50 text-royal-600">
                <Laptop className="size-4" aria-hidden />
              </span>
              <span className="text-left">
                <span className="block font-heading text-xs font-bold text-navy-900">Computer Education</span>
                <span className="block text-[11px] text-slate-500">Hands-on Lab Sessions</span>
              </span>
            </div>

            <div className="absolute right-4 -bottom-5 flex items-center gap-2.5 rounded-2xl border border-saffron-200 bg-white/95 px-4 py-2.5 shadow-lift backdrop-blur sm:-right-4">
              <span className="grid size-9 place-items-center rounded-xl bg-saffron-50 text-saffron-600">
                <Cpu className="size-4" aria-hidden />
              </span>
              <span className="text-left">
                <span className="block font-heading text-xs font-bold text-navy-900">Practical Learning</span>
                <span className="block text-[11px] text-slate-500">Guided Skill Building</span>
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-navy-900 px-4 py-3 text-white sm:mt-4">
              <div className="flex items-center gap-2 text-xs font-semibold sm:text-sm">
                <Sparkles className="size-4 text-saffron-400" aria-hidden />
                Career Skills — Hardware, Accounting, Programming &amp; Office
              </div>
              <Link href="/courses" className="text-xs font-semibold text-saffron-300 hover:underline">
                View Fees →
              </Link>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
