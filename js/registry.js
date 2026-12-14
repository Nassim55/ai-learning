// The curriculum. Order matters: a lesson may only depend on lessons before it.
// `prereqs` are the lessons whose ideas this one directly uses; the map draws them.
// To publish a lesson: write lessons/NN-id.js, set status to 'ready' and add `load`.

export const parts = [
  { id: 'foundations', n: 'I', title: 'Foundations', colour: 'var(--part-1)',
    blurb: 'What it means for a machine to learn, and the maths it runs on.' },
  { id: 'networks', n: 'II', title: 'Neural networks', colour: 'var(--part-2)',
    blurb: 'From one artificial neuron to deep networks trained by backpropagation.' },
  { id: 'language', n: 'III', title: 'Language models', colour: 'var(--part-3)',
    blurb: 'Turning text into numbers, predicting the next token, and the transformer.' },
  { id: 'llms', n: 'IV', title: 'Large language models in practice', colour: 'var(--part-4)',
    blurb: 'How frontier models are trained, aligned, served and built upon.' },
];

export const lessons = [
  {
    id: 'what-is-learning', n: 1, part: 'foundations', status: 'ready',
    title: 'What “learning” means',
    summary: 'A model is a function with adjustable knobs. Learning is turning the knobs until the function fits the data.',
    prereqs: [],
    topics: ['Data, inputs and targets', 'Models and parameters', 'Measuring error with a loss', 'Fitting a line by hand', 'Parameter space'],
    load: () => import('../lessons/01-what-is-learning.js'),
  },
  {
    id: 'vectors-and-matrices', n: 2, part: 'foundations', status: 'ready',
    title: 'Vectors, dot products and matrices',
    summary: 'Lists of numbers as arrows. The dot product measures similarity; a matrix transforms space.',
    prereqs: ['what-is-learning'],
    topics: ['Vectors as lists and as arrows', 'Adding and scaling', 'Length', 'Dot product and cosine similarity', 'Matrices as transformations', 'Matrix–vector products'],
    load: () => import('../lessons/02-vectors-and-matrices.js'),
  },
  {
    id: 'gradient-descent', n: 3, part: 'foundations', status: 'ready',
    title: 'Derivatives and gradient descent',
    summary: 'Slopes tell you which way is downhill. Follow them, one small step at a time, to the bottom of the loss.',
    prereqs: ['what-is-learning', 'vectors-and-matrices'],
    topics: ['Derivatives as slopes', 'The chain rule', 'Gradient descent in one dimension', 'Learning rate', 'Partial derivatives and the gradient', 'Descending a loss surface'],
    load: () => import('../lessons/03-gradient-descent.js'),
  },
  {
    id: 'training-loop', n: 4, part: 'foundations', status: 'ready',
    title: 'Loss functions and the training loop',
    summary: 'Linear regression end to end: choose a loss, compute gradients, update, repeat. The loop every model uses.',
    prereqs: ['gradient-descent'],
    topics: ['Squared versus absolute error, and outliers', 'Many inputs at once with vectors', 'The loop: predict, measure, differentiate, update', 'Epochs and loss curves', 'Feature scaling'],
    load: () => import('../lessons/04-training-loop.js'),
  },
  {
    id: 'the-neuron', n: 5, part: 'networks', status: 'soon',
    title: 'The neuron',
    summary: 'A weighted sum followed by a squashing function. Enough to draw a straight decision boundary, and no more.',
    prereqs: ['vectors-and-matrices', 'training-loop'],
    topics: ['Classification', 'The sigmoid as a probability', 'Log loss (cross-entropy)', 'Decision-boundary playground', 'Why one neuron cannot learn XOR'],
  },
  {
    id: 'backpropagation', n: 6, part: 'networks', status: 'soon',
    title: 'Neural networks and backpropagation',
    summary: 'Stack neurons in layers and they can bend boundaries. The chain rule tells every weight how to change.',
    prereqs: ['gradient-descent', 'the-neuron'],
    topics: ['Layers as matrix products plus a nonlinearity', 'Computational graphs', 'Backpropagation, step by step', 'A tiny autograd engine', 'Training a network live in the browser'],
  },
  {
    id: 'training-in-practice', n: 7, part: 'networks', status: 'soon',
    title: 'Training in practice',
    summary: 'Overfitting and validation, mini-batches, optimisers such as Adam, and why initialisation matters.',
    prereqs: ['backpropagation'],
    topics: ['Overfitting and generalisation', 'Train, validation and test sets', 'Mini-batches and stochastic gradient descent', 'Momentum and Adam', 'Initialisation and normalisation', 'Regularisation'],
  },
  {
    id: 'tokens-and-embeddings', n: 8, part: 'language', status: 'soon',
    title: 'Text as numbers: tokens and embeddings',
    summary: 'Byte-pair encoding turns text into tokens; embeddings turn tokens into vectors whose directions carry meaning.',
    prereqs: ['vectors-and-matrices', 'backpropagation'],
    topics: ['Characters, words and subwords', 'Byte-pair encoding, built live', 'One-hot vectors', 'Embedding tables', 'Similarity in embedding space'],
  },
  {
    id: 'language-modelling', n: 9, part: 'language', status: 'soon',
    title: 'Language modelling',
    summary: 'Predict the next token. Softmax, cross-entropy, a bigram model trained in your browser, sampling and temperature.',
    prereqs: ['the-neuron', 'tokens-and-embeddings'],
    topics: ['Next-token prediction', 'Softmax over a vocabulary', 'A bigram model', 'Sampling, temperature, top-k and top-p', 'Perplexity'],
  },
  {
    id: 'transformer', n: 10, part: 'language', status: 'soon',
    title: 'Attention and the transformer',
    summary: 'Let every token look at every other token. Queries, keys, values, multi-head attention and the transformer block.',
    prereqs: ['training-in-practice', 'language-modelling'],
    topics: ['Why context matters', 'Queries, keys and values', 'Causal masking', 'Multi-head attention', 'Positional information', 'The transformer block: attention, MLP, residuals, normalisation'],
  },
  {
    id: 'training-at-scale', n: 11, part: 'llms', status: 'soon',
    title: 'Training LLMs at scale',
    summary: 'Data pipelines, GPUs and parallelism, mixed precision, and the scaling laws that predict loss from compute.',
    prereqs: ['transformer'],
    topics: ['Where the data comes from', 'FLOPs and GPU memory', 'Data, tensor and pipeline parallelism', 'Mixed precision', 'Scaling laws and compute-optimal training'],
  },
  {
    id: 'base-to-assistant', n: 12, part: 'llms', status: 'soon',
    title: 'From base model to assistant',
    summary: 'Supervised fine-tuning, reward models, RLHF and direct preference optimisation.',
    prereqs: ['training-at-scale'],
    topics: ['What a base model does', 'Supervised fine-tuning on conversations', 'Preference data and reward models', 'RLHF', 'Direct preference optimisation', 'Constitutional approaches'],
  },
  {
    id: 'inference', n: 13, part: 'llms', status: 'soon',
    title: 'Inference engineering',
    summary: 'The KV cache, batching, quantisation, speculative decoding, and where cost and latency come from.',
    prereqs: ['transformer'],
    topics: ['Prefill versus decode', 'The KV cache', 'Batching and throughput', 'Quantisation', 'Speculative decoding', 'Cost and latency arithmetic'],
  },
  {
    id: 'building-with-llms', n: 14, part: 'llms', status: 'soon',
    title: 'Building with LLMs',
    summary: 'Prompting, tool use, retrieval-augmented generation, agents, and evals that tell you whether any of it works.',
    prereqs: ['base-to-assistant', 'inference'],
    topics: ['Prompting as conditioning', 'Tool use', 'Retrieval-augmented generation', 'Agents and loops', 'Evals'],
  },
];

export const byId = Object.fromEntries(lessons.map((l) => [l.id, l]));
export const partById = Object.fromEntries(parts.map((p) => [p.id, p]));

// Sanity check: prerequisites must exist and come earlier.
for (const l of lessons) {
  for (const p of l.prereqs) {
    if (!byId[p] || byId[p].n >= l.n) console.error(`Bad prerequisite ${p} for lesson ${l.id}`);
  }
}

/** Lessons that list `id` as a prerequisite. */
export function dependents(id) {
  return lessons.filter((l) => l.prereqs.includes(id));
}
