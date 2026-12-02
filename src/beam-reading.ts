import {ANTARES_DERIVATIONS,equationButton} from './antares-derivations.js';
const source=['CERN Accelerator School: transverse dynamics','https://arxiv.org/abs/2107.02614'] as const;
const m=String.raw;
Object.assign(ANTARES_DERIVATIONS,{
 'beam-rigidity':{title:'From magnetic force to quadrupole focusing',setting:'Use positive protons with fixed reference momentum p₀. The longitudinal coordinate s follows the straight design axis.',steps:[
  ['Magnetic force changes direction without changing kinetic energy. Relativity determines the momentum even when transport is paraxial.',m`\frac{d\mathbf p}{dt}=q\mathbf v\times\mathbf B,\quad pc=\sqrt{K(K+2mc^2)},\quad B\rho=\frac{p_0}{q}`],
  ['For a normal quadrupole use By = Gx and Bx = Gy. Divide the transverse force by longitudinal momentum and speed.',m`x''+kx=0,\quad y''-ky=0,\quad k=\frac{G}{(B\rho)(1+\delta)},\quad\delta=\frac{p-p_0}{p_0}`],
  ['An offset d translates the magnetic center. The force acts on position relative to that center.',m`x''+k(x-d)=0`],
 ],interpretation:'Primes mean derivatives with respect to s. G is in T/m, rigidity in T m, and k in m⁻². Small slopes, constant longitudinal momentum, hard field boundaries, and no self-fields are approximations.',source},
 'beam-map':{title:'Solve the hard-edge transport map',setting:'Inside each segment k is constant. The state is (x, x′); its slope is dimensionless.',steps:[
  ['Write the second-order equation as a first-order system and exponentiate its constant generator.',m`\frac{d}{ds}\begin{pmatrix}x\\x'\end{pmatrix}=A\begin{pmatrix}x\\x'\end{pmatrix},\quad A=\begin{pmatrix}0&1\\-k&0\end{pmatrix},\quad M=e^{AL}`],
  ['For positive k obtain an oscillatory solution. For negative k replace cosine and sine by their hyperbolic counterparts.',m`M(k,L)=\begin{pmatrix}\cos(\sqrt{k}L)&\sin(\sqrt{k}L)/\sqrt{k}\\-\sqrt{k}\sin(\sqrt{k}L)&\cos(\sqrt{k}L)\end{pmatrix}`],
  ['The zero-gradient limit is a drift. Multiply maps in traversal order, with the first map on the right.',m`M(0,L)=\begin{pmatrix}1&L\\0&1\end{pmatrix},\quad M_{\rm line}=M_n\cdots M_2M_1,\quad M^TJM=J,\quad J=\begin{pmatrix}0&1\\-1&0\end{pmatrix}`],
 ],interpretation:'Exact segment maps have no integration-step error in this linear model. Aperture sampling still has spatial error. Slopes are proportional to canonical momentum only at fixed particle momentum.',source},
 'beam-emittance':{title:'Transport a distribution rather than a single ray',setting:'Subtract the sample centroid before forming second moments. Use a fixed-momentum, uncoupled, lossless ensemble for the invariant test.',steps:[
  ['Define the covariance and root-mean-square geometric emittance.',m`\Sigma=\begin{pmatrix}\langle\tilde x^2\rangle&\langle\tilde x\tilde x'\rangle\\\langle\tilde x\tilde x'\rangle&\langle\tilde x'^2\rangle\end{pmatrix},\quad\epsilon=\sqrt{\det\Sigma}`],
  ['Define the Twiss parameters, which describe the ellipse shape. They do not specify individual particles.',m`\Sigma=\epsilon\begin{pmatrix}\beta_T&-\alpha_T\\-\alpha_T&\gamma_T\end{pmatrix},\quad\gamma_T=(1+\alpha_T^2)/\beta_T`],
  ['Apply the same linear map to each particle. A unit determinant preserves the covariance determinant.',m`\Sigma_f=M\Sigma_iM^T,\quad\det M=1\Rightarrow\epsilon_f=\epsilon_i,\quad\epsilon_n=\beta_{\rm rel}\gamma_{\rm rel}\epsilon`],
 ],interpretation:'βT is a Twiss length, not speed divided by light speed. Projected emittance can change with momentum spread. Scraping changes the population, so survivor emittance is not an invariant or proof of improved beam quality.',source},
 'beam-envelope':{title:'Connect envelope size to forces and model limits',setting:'For the single-momentum linear model let σ² = εβT. Differentiate the covariance equations. Use fixed ε and no losses.',steps:[
  ['The covariance evolves by Σ′ = AΣ + ΣAᵀ. Eliminate its off-diagonal term to obtain the RMS envelope equation.',m`\sigma''+k\sigma-\epsilon^2/\sigma^3=0`],
  ['For an illustrative round KV distribution, edge radius R = 2σ and edge emittance εedge = 4ε. Add its ideal self-field.',m`R''+kR-\epsilon_{\rm edge}^2/R^3-\mathcal K/R=0,\quad\mathcal K=\frac{2I}{I_A\beta_{\rm rel}^3\gamma_{\rm rel}^3},\quad I_A=\frac{4\pi\epsilon_0mc^3}{q}`],
  ['Compare self-field and emittance terms at injection. This is a screening ratio, not a self-consistent beam calculation.',m`\eta_{\rm sc}=\mathcal K R^2/\epsilon_{\rm edge}^2`],
 ],interpretation:'The simulated ensemble is Gaussian, not KV. This ratio only estimates when a separate collective model may be needed. Neither current effects nor acceleration are simulated here.',source:['USPAS: focusing intense beams','https://uspas.fnal.gov/materials/24RohnertPark/PILA/4.Focusing_Intense_Beams.pdf']},
});
export function beamReading(){return `
 <h2>Transport a proton beam through a focusing channel</h2>
 <p>A single particle can pass through a small opening while most of a beam strikes its wall. Beam transport therefore requires a distribution of positions, angles, and momenta. This study connects that distribution to a dimensional lattice and a finite circular aperture.</p>
 <p><a href="#beam-geometry">Figure 3 shows the calculated paths</a>, <a href="#beam-envelope">Figure 4 shows the envelope</a>, and <a href="#beam-phase">Figure 5 shows phase space</a>. Read them together with the equations below.</p>
 <p>The example uses 10 MeV protons and two quadrupoles. These are declared teaching inputs, not public Antares beam requirements. Read the equations, vary the gradient, and compare transmission with beam size before choosing a setting.</p>
 <section class="chapter-section"><h3>Convert kinetic energy into magnetic rigidity</h3>
 <p>The Lorentz force gives the particle equation. Magnetic rigidity measures how difficult a charged particle is to deflect. At fixed gradient, increasing momentum weakens focusing. A quadrupole focuses one transverse plane while defocusing the other; the second quadrupole reverses those roles.</p>
 ${equationButton('beam-rigidity','pc = √[K(K + 2mc²)]; Bρ = p/q; k = G/[Bρ(1 + δ)]')}
 <p>Here K is kinetic energy, G is gradient, and δ is fractional momentum error. The code uses metres, radians, and tesla. It uses relativistic momentum but paraxial transverse equations. It excludes fringe fields, coupling, acceleration, scattering, and self-fields.</p></section>
 <section class="chapter-section"><h3>Follow the same lattice in the model and plots</h3>
 <p>The entrance drift is 0.25 m, QF is 0.15 m, the central drift is 0.50 m, QD is 0.15 m, and the exit drift is 0.25 m. QF has positive gradient; QD has equal negative gradient. Click a housing to identify the corresponding segment.</p>
 ${equationButton('beam-map','uout = M(k, L) uin; x″ + kx = 0; y″ − ky = 0')}
 <p>Each segment uses its exact linear map. The visible paths use calculated particle coordinates. Transverse dimensions are enlarged 80 times in 3D, including the aperture and offsets. Housings are illustrative cutaways; longitudinal positions remain in metres. Pink marks show the first sampled aperture crossing.</p></section>
 <section class="chapter-section"><h3>Distinguish beam size, centroid motion, and emittance</h3>
 <p>The injected Gaussian has RMS geometric emittance 1 mm mrad. Default Twiss values are βT = 0.35 m and αT = 0 in each plane. Change βT to change size at fixed emittance; change αT to introduce position–angle correlation. These controls describe injection mismatch, not a periodic matched solution. The finite sample fluctuates about the population values.</p>
 ${equationButton('beam-emittance','ε = √det Σ; Σout = MΣinMᵀ; εn = βrel γrel ε')}
 <p>A displaced magnet moves the centroid. Momentum spread gives particles different focusing strengths. Losses remove part of the distribution. A smaller survivor emittance after scraping does not establish better transport. The plotted three-sigma bands are projected summaries, not a circular containment guarantee.</p></section>
 <section class="chapter-section"><h3>Choose aperture and gradient against declared targets</h3>
 <p>For this exercise require at least 99% simulated transmission and positive three-sigma projected clearance everywhere. These are teaching targets. A wider aperture increases clearance but can increase magnet size and field requirements. Stronger focusing can reduce one envelope while increasing the other.</p>
 <p>At aperture radius a with magnetic-center offset d, the maximum ideal field at the aperture is G(a + |d|). This product exposes one field requirement; it does not predict coil current, power, cooling, saturation, or cost. Use the comparison table below to examine both planes, losses, and pole field together.</p></section>
 <section class="chapter-section"><h3>Test the calculation before trusting the choice</h3>
 <p>Recover the drift limit and check unit map determinant. Then remove momentum spread and losses to test geometric-emittance conservation. The diagnostic compares a second-order kick–drift–kick integrator with the exact maps. Refining the aperture sampling and increasing particle count address different errors.</p>
 <p>The sensitivity table repeats four fixed seeds for each setting. Its range measures seed sensitivity, not a confidence interval for the physical machine. Count doubling retains the original draws and adds particles; it is not an independent repeat. The binomial standard error assumes independent particles and fixed input distributions. At zero or full transmission its plug-in estimate vanishes; that does not establish certainty. Neither statistic measures model error.</p>
 <p id="beam-reference">Loading the independent reference record…</p></section>
 <section class="chapter-section"><h3>Decide when this model stops answering the question</h3>
 ${equationButton('beam-envelope','σ″ + kσ − ε²/σ³ = 0; ηsc = 𝒦R²/εedge²')}
 <p id="beam-space-charge"></p>
 <p>A collective solver is needed when self-fields matter. Fringe fields and large angles require more complete particle equations. Measured beam data are required for physical validation. Agreement with an independent solver establishes numerical verification within matched assumptions.</p></section>
 <fieldset><legend>Defend an engineering setting</legend><label for="beam-decision">State your setting, transmission and clearance evidence, sensitivity, and the next measurement or calculation needed.</label><textarea id="beam-decision" rows="5"></textarea><button type="button" id="beam-export">Download inputs, particles, results, and decision</button><p id="beam-export-status" role="status"></p></fieldset>`;}
