---
order: 2
label: Case 2
title: Paper Diagnostics for Viral Disease
summary: A paper-based Zika test, evaluated in Recife, Brazil, on patient samples from the 2015–16 outbreak.
meta: "Pardee / Collins Labs · Patient-sample study: Recife, Brazil · 2022"
lede: A paper-based test, originally developed for Zika, that matched a PCR test on 98.5% of patient samples and is read by a portable $500 device.
image: photo-paper-diagnostic.webp
image_alt: A paper-based diagnostic test strip held in a hand
icon: icon-readout.svg
well: sand
stat: 98.5%
stat_caption: agreement with the CDC's PCR test on 268 patient samples
sources:
  - text: "Karlikow et al. (2022). Field validation of the performance of paper-based tests for the detection of the Zika and chikungunya viruses in serum samples. Nature Biomedical Engineering."
    url: https://doi.org/10.1038/s41551-022-00850-0
  - text: "Pardee et al. (2016). Rapid, low-cost detection of Zika virus using programmable biomolecular components. Cell."
    url: https://doi.org/10.1016/j.cell.2016.04.059
  - text: "University of Toronto (2022). On the Brazilian team and En Carta Diagnostics."
    url: https://www.utoronto.ca/news/we-took-it-real-world-and-it-worked-rapid-zika-testing-platform-clears-hurdle-brazil-trial
---
<div class="photo-pair">
  <figure><img src="{{ base_url }}/static/img/photo-pardee-team.webp" alt="The research team on a hillside" loading="lazy"></figure>
  <figure><img src="{{ base_url }}/static/img/photo-paper-diagnostic.webp" alt="A paper-based diagnostic test strip held in a hand" loading="lazy"></figure>
</div>

<div class="stats">
  <div class="stat"><div class="number">98.5%</div><div class="caption">agreement with the CDC's PCR test for Zika</div></div>
  <div class="stat"><div class="number">268</div><div class="caption">patient samples, collected during the 2015–16 outbreak in Pernambuco, Brazil</div></div>
  <div class="stat"><div class="number">69 of 73</div><div class="caption">infections detected, with no false positives</div></div>
  <div class="stat"><div class="number">$5.48</div><div class="caption">in reagents per test, not counting about $5 to extract RNA from each sample</div></div>
</div>

## The technology

- Cell-free RNA sensors on paper discs that turn from yellow to purple
- PLUM reader: about $500, portable
- Can be reprogrammed for other pathogens. A chikungunya version agreed with PCR on 64 of 65 samples

<figure class="diagram"><img src="{{ base_url }}/static/img/dia-sensor.webp" alt="Diagram of sensor development on a paper disc" loading="lazy"></figure>

<figure class="diagram"><img src="{{ base_url }}/static/img/dia-zika-readout.webp" alt="Diagram of the Zika visual readout: yellow negative, purple positive" loading="lazy"></figure>

## What helped it work in the field

- The evaluation was run in Recife, where Zika had hit hard, rather than only in the lab that invented the test
- No PCR machine needed for the test itself
- Software in the reader calls the result, so nobody has to judge the color

## What still has to improve

- **Sample preparation.** RNA was still extracted from each patient sample with lab kits
- **Storage.** Earlier work showed these tests can be freeze-dried to travel without refrigeration, but this study did not use the freeze-dried version
- **Cost.** The price is based on research-grade reagents. The authors expect it to fall at larger scale

## What the partnership looked like

- A team at Fiocruz, the Brazilian public health institute, led the Brazilian side of the study, and its researchers are co-authors
- Patient samples were tested in Recife, by the study's partners there
- The paper's lead author went on to co-found a company, En Carta Diagnostics, in Paris

## Why this case matters

- It compares a synthetic biology test with standard PCR on real patient samples, in the region the disease affected
- It shows how much work sits between a promising 2016 prototype and a 2022 field evaluation

<div class="panel-dark">
  <blockquote class="pull-quote"><p>"Access to bioreagents is a real limit in the Global South — antibodies and enzymes get stuck in customs, and cost far more once they arrive."</p><cite>Keith Pardee · University of Toronto — Paper Diagnostics</cite></blockquote>
</div>
