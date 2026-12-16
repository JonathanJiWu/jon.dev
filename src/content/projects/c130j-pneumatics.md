---
title: Aircraft systems for flight-simulator add-ons
summary: Aircraft systems, cockpit displays and avionics logic in C++ for add-ons on Lockheed Martin’s Prepar3D and Microsoft Flight Simulator, including the C-130J and other military aircraft.
kind: Professional
org: Military Visualizations Inc.
role: Software Engineer
period: 2021 – 2025
stack: [C++, Object-oriented design, Direct2D, JavaScript, Prepar3D, Microsoft Flight Simulator]
order: 1
image: ../../assets/projects/c130j-pneumatics.webp
imageAlt: An illustration of two cockpit display units side by side. One shows a bleed-air synoptic, with four engines feeding a manifold through their bleed valves, two air-conditioning packs and the cabin zones with their temperatures. The other shows cabin pressure, with dials for cabin altitude, rate and differential pressure, and the cabin following its schedule as the aircraft climbs.
imageNote: An illustration of the kind of systems and displays I built. The add-ons’ own screens are proprietary.
figure: cabin-loop
---

## The job

Flight-simulator add-ons replace an aircraft inside an existing simulator. My part was the aircraft's systems: understanding how a real system behaves, from its documentation, and reproducing that behavior in software so the cockpit responds the way the real aircraft does. The simulator itself, Lockheed Martin's Prepar3D or Microsoft Flight Simulator, provides the world and the flight model; the add-on provides everything the crew sees and touches.

## What I built

- Logic and numerical calculations for bleed-air and environmental-control systems (cabin pressure and temperature), plus cruise-control algorithms.
- Cockpit instruments and displays drawn with Direct2D sprites, including radar display behavior, all driven by the simulated aircraft's systems.
- Onboard flight-computer functions that consolidate aircraft data to compute airspeed and approach information.
- GPS integration: GPS data feeding the aircraft's displays, 3D behavior and flight model.
- User-adjustable flight-tablet interfaces built with JavaScript-based frameworks.

Projects included the C-130J and other military aircraft such as the AC-130J, T-6A and TH-1H; work on the latter involved information restricted on a need-to-know basis.

## Shipping it

Several of the add-ons became best sellers, and I kept a record of zero codebase-breaking incidents across more than three years and hundreds of build iterations.

## See the idea at work

The add-ons' code and screens stay private, but the cabin-pressure loop below, also in the [Experience section](../../#cabin-loop), shows the kind of system I worked on, in this site's own simplified version: bleed air flows in, a PI controller opens and closes the outflow valve, and the cabin follows its schedule through a climb, a cruise and a descent. Change the gains, or turn the feedback off, and watch what the cabin does. It's an illustration, not MilViz code.
