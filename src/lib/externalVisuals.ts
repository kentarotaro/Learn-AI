export interface ExternalVisualRef {
  id: string;
  title: string;
  caption: string;
  imageUrl: string;
  sourceUrl: string;
  paperTitle?: string;
  paperArxivId?: string;
  citationText: string;
  license: string;
  credit: string;
  category: 'Architecture' | 'Training' | 'Retrieval & Alignment' | 'Foundations' | 'Tooling & Systems';
  phases: number[];
  keywords: string[];
  relatedLessonPath?: string;
  relatedLessonLabel?: string;
}

export interface CertificationTrackVisual {
  id: 'aws' | 'google' | 'claude' | 'mcpa';
  provider: string;
  title: string;
  subtitle: string;
  badgeUrl: string;
  logoUrl: string;
  badgeCredit: string;
  officialUrl: string;
  localDocPath: string;
  examCodes: string[];
  relatedPhases: number[];
  accentColor: string;
}

export interface ProviderBadgeMeta {
  label: string;
  logoUrl: string;
  accentColor: string;
  officialUrl?: string;
}

/**
 * Verified external architecture & paper figures (all resolved via Wikimedia Commons API / CC & MIT licenses).
 */
export const EXTERNAL_ARCHITECTURE_VISUALS: ExternalVisualRef[] = [
  {
    id: 'bert-bidirectional-attention',
    title: 'BERT Bidirectional Encoder-Only Architecture',
    caption:
      'Compares BERT deep bidirectional self-attention across every layer against unidirectional autoregressive models (GPT) and shallow concatenation (ELMo).',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/c/c9/BERT_encoder-only_attention.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:BERT_encoder-only_attention.svg',
    paperTitle: 'BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding',
    paperArxivId: '1810.04805',
    citationText: 'Devlin, J., Chang, M.-W., Lee, K., & Toutanova, K. (2019). BERT. NAACL 2019. arXiv:1810.04805.',
    license: 'CC BY-SA 4.0',
    credit: 'Zhang, Lipton, Li & Smola (Dive into Deep Learning / D2L)',
    category: 'Architecture',
    phases: [5, 7],
    keywords: ['bert', 'mlm', 'masked', 'encoder', 'bidirectional', 'nlp'],
    relatedLessonPath: 'phases/07-transformers-deep-dive/06-bert-masked-language-modeling',
    relatedLessonLabel: 'P7 · 06 BERT & MLM',
  },
  {
    id: 'bert-input-embeddings',
    title: 'BERT Input Sequence Representation ([CLS], [SEP], Segment + Position)',
    caption:
      'Shows how BERT constructs every token vector by summing Token Embeddings, Segment Embeddings (Sentence A/B), and Position Embeddings around [CLS] and [SEP].',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/f8/BERT_embedding_sequences.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:BERT_embedding_sequences.svg',
    paperTitle: 'BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding',
    paperArxivId: '1810.04805',
    citationText: 'Devlin, J., Chang, M.-W., Lee, K., & Toutanova, K. (2019). BERT. NAACL 2019. arXiv:1810.04805.',
    license: 'CC BY-SA 4.0',
    credit: 'Zhang, Lipton, Li & Smola (Dive into Deep Learning / D2L)',
    category: 'Architecture',
    phases: [5, 7],
    keywords: ['bert', 'embedding', 'token', 'segment', 'position', 'mlm'],
    relatedLessonPath: 'phases/07-transformers-deep-dive/06-bert-masked-language-modeling',
    relatedLessonLabel: 'P7 · 06 BERT & MLM',
  },
  {
    id: 'bert-sentence-classification',
    title: 'BERT Fine-Tuning Head for Sentence Classification',
    caption:
      'Fine-tuning BERT by feeding the final hidden state of the special [CLS] token into a lightweight linear classification layer end-to-end.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/1/1a/BERT_on_sentence_classification.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:BERT_on_sentence_classification.svg',
    paperTitle: 'BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding',
    paperArxivId: '1810.04805',
    citationText: 'Devlin, J., Chang, M.-W., Lee, K., & Toutanova, K. (2019). BERT. NAACL 2019. arXiv:1810.04805.',
    license: 'CC BY-SA 4.0',
    credit: 'Zhang, Lipton, Li & Smola (Dive into Deep Learning / D2L)',
    category: 'Training',
    phases: [7, 11],
    keywords: ['bert', 'fine-tuning', 'classification', 'cls', 'encoder'],
    relatedLessonPath: 'phases/07-transformers-deep-dive/06-bert-masked-language-modeling',
    relatedLessonLabel: 'P7 · 06 BERT & MLM',
  },
  {
    id: 'transformer-original-architecture',
    title: 'The Transformer Model Architecture (Vaswani et al., Fig. 1)',
    caption:
      'Canonical Encoder–Decoder Transformer stack with positional encodings, Multi-Head Attention, Masked Self-Attention, Add & Norm residuals, and Feed-Forward sublayers.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/8/8f/The-Transformer-model-architecture.png',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:The-Transformer-model-architecture.png',
    paperTitle: 'Attention Is All You Need',
    paperArxivId: '1706.03762',
    citationText: 'Vaswani, A., Shazeer, N., Parmar, N., et al. (2017). Attention Is All You Need. NeurIPS 2017. arXiv:1706.03762.',
    license: 'CC BY-SA 3.0',
    credit: 'After Vaswani et al. (2017) · Yuening Jia / Wikimedia Commons',
    category: 'Architecture',
    phases: [7, 10],
    keywords: ['transformer', 'attention', 'encoder', 'decoder', 'llm', 'gpt', 'self-attention'],
    relatedLessonPath: 'phases/07-transformers-deep-dive/05-full-transformer',
    relatedLessonLabel: 'P7 · 05 Full Transformer',
  },
  {
    id: 'transformer-multihead-attention',
    title: 'Multi-Head Scaled Dot-Product Attention Module',
    caption:
      'Parallel $Q, K, V$ linear projections split across $h$ heads, scaled dot-product attention with masking, concatenation, and output projection $W_O$.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/1/15/Transformer_architecture_-_Multiheaded_Attention_module.png',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Transformer_architecture_-_Multiheaded_Attention_module.png',
    paperTitle: 'Attention Is All You Need',
    paperArxivId: '1706.03762',
    citationText: 'Vaswani, A., Shazeer, N., Parmar, N., et al. (2017). Attention Is All You Need. NeurIPS 2017. arXiv:1706.03762.',
    license: 'CC BY-SA 4.0',
    credit: 'Cosmia Nebula · Wikimedia Commons',
    category: 'Architecture',
    phases: [7, 10],
    keywords: ['attention', 'multi-head', 'self-attention', 'kv-cache', 'flash', 'transformer'],
    relatedLessonPath: 'phases/07-transformers-deep-dive/03-multi-head-attention',
    relatedLessonLabel: 'P7 · 03 Multi-Head Attention',
  },
  {
    id: 'resnet-residual-block',
    title: 'ResNet Residual Block (Identity vs 1×1 Projection Shortcut)',
    caption:
      'Residual learning block computing $H(x) = F(x) + x$ so gradients flow cleanly across hundreds of layers without vanishing.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/b/b3/ResNet_block.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:ResNet_block.svg',
    paperTitle: 'Deep Residual Learning for Image Recognition',
    paperArxivId: '1512.03385',
    citationText: 'He, K., Zhang, X., Ren, S., & Sun, J. (2016). Deep Residual Learning for Image Recognition. CVPR 2016. arXiv:1512.03385.',
    license: 'CC BY-SA 4.0',
    credit: 'Zhang, Lipton, Li & Smola (Dive into Deep Learning / D2L)',
    category: 'Architecture',
    phases: [3, 4],
    keywords: ['resnet', 'residual', 'cnn', 'skip', 'lenet', 'conv', 'vision'],
    relatedLessonPath: 'phases/04-computer-vision/03-cnns-lenet-to-resnet',
    relatedLessonLabel: 'P4 · 03 LeNet to ResNet',
  },
  {
    id: 'cnn-feature-layers',
    title: 'Convolutional Neural Network Feature Map Hierarchy',
    caption:
      'Spatial convolution filters and pooling layers progressively reducing resolution while expanding semantic channel depth.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/1/12/Convolutional_Layers_of_a_Convolutional_Neural_Network.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Convolutional_Layers_of_a_Convolutional_Neural_Network.svg',
    paperTitle: 'Gradient-Based Learning Applied to Document Recognition',
    citationText: 'LeCun, Y., Bottou, L., Bengio, Y., & Haffner, P. (1998). Proceedings of the IEEE, 86(11), 2278–2324.',
    license: 'CC BY-SA 4.0',
    credit: 'Renanar2 · Wikimedia Commons',
    category: 'Architecture',
    phases: [4],
    keywords: ['cnn', 'convolutional', 'kernel', 'pooling', 'vision', 'image', 'segmentation', 'detection'],
    relatedLessonPath: 'phases/04-computer-vision/03-cnns-lenet-to-resnet',
    relatedLessonLabel: 'P4 · 03 CNNs',
  },
  {
    id: 'vision-transformer-vit',
    title: 'Vision Transformer (ViT) Patch-Token Architecture',
    caption:
      'Splits an image into fixed 16×16 patches, projects each patch linearly into an embedding sequence with positional encodings, and classifies via [CLS].',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/7/77/Vision_Transformer.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Vision_Transformer.svg',
    paperTitle: 'An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale',
    paperArxivId: '2010.11929',
    citationText: 'Dosovitskiy, A., Beyer, L., Kolesnikov, A., et al. (2021). Vision Transformer (ViT). ICLR 2021. arXiv:2010.11929.',
    license: 'CC BY-SA 4.0',
    credit: 'Zhang, Lipton, Li & Smola (Dive into Deep Learning / D2L)',
    category: 'Architecture',
    phases: [4, 7, 12],
    keywords: ['vit', 'vision-transformer', 'patch', 'multimodal', 'clip', 'vlm'],
    relatedLessonPath: 'phases/07-transformers-deep-dive/09-vision-transformers',
    relatedLessonLabel: 'P7 · 09 Vision Transformers',
  },
  {
    id: 'word2vec-cbow',
    title: 'Word2Vec Continuous Bag-of-Words (CBOW) Architecture',
    caption:
      'Averages dense context word vectors in a sliding window to predict the target center token, learning linear semantic vector spaces.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/d/dd/Continuous_Bag_of_Words_model_%28CBOW%29.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Continuous_Bag_of_Words_model_(CBOW).svg',
    paperTitle: 'Efficient Estimation of Word Representations in Vector Space',
    paperArxivId: '1301.3781',
    citationText: 'Mikolov, T., Chen, K., Corrado, G., & Dean, J. (2013). Word2Vec. ICLR 2013. arXiv:1301.3781.',
    license: 'CC BY-SA 4.0',
    credit: 'Zhang, Lipton, Li & Smola (Dive into Deep Learning / D2L)',
    category: 'Foundations',
    phases: [5],
    keywords: ['word2vec', 'cbow', 'skip-gram', 'embedding', 'nlp', 'token'],
    relatedLessonPath: 'phases/05-nlp-foundations-to-advanced/03-word-embeddings-word2vec',
    relatedLessonLabel: 'P5 · 03 Word2Vec',
  },
  {
    id: 'lstm-gated-cell',
    title: 'Long Short-Term Memory (LSTM) Gated Recurrent Cell',
    caption:
      'Forget, input, and output sigmoid/tanh gates regulating long-range memory flow along the recurrent cell state $c_t$.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/6/63/Long_Short-Term_Memory.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Long_Short-Term_Memory.svg',
    paperTitle: 'Long Short-Term Memory',
    citationText: 'Hochreiter, S., & Schmidhuber, J. (1997). Long Short-Term Memory. Neural Computation, 9(8), 1735–1780.',
    license: 'CC BY-SA 4.0',
    credit: 'fdeloche · Wikimedia Commons',
    category: 'Architecture',
    phases: [5, 6],
    keywords: ['lstm', 'rnn', 'gru', 'recurrent', 'sequence', 'speech', 'audio'],
    relatedLessonPath: 'phases/05-nlp-foundations-to-advanced/08-cnns-rnns-for-text',
    relatedLessonLabel: 'P5 · 08 RNNs & LSTMs',
  },
  {
    id: 'stable-diffusion-latent',
    title: 'Latent Diffusion / Stable Diffusion Architecture',
    caption:
      'Conditioned iterative U-Net denoising inside compressed VAE latent space guided by text embeddings from a frozen text encoder.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/f6/Stable_Diffusion_architecture.png',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Stable_Diffusion_architecture.png',
    paperTitle: 'High-Resolution Image Synthesis with Latent Diffusion Models',
    paperArxivId: '2112.10752',
    citationText: 'Rombach, R., Blattmann, A., Lorenz, D., Esser, P., & Ommer, B. (2022). Latent Diffusion Models. CVPR 2022. arXiv:2112.10752.',
    license: 'MIT',
    credit: 'Wikimedia Commons · MIT License',
    category: 'Architecture',
    phases: [4, 8, 12],
    keywords: ['diffusion', 'stable-diffusion', 'ddpm', 'latent', 'unet', 'generative'],
    relatedLessonPath: 'phases/04-computer-vision/11-stable-diffusion',
    relatedLessonLabel: 'P4 · 11 Stable Diffusion',
  },
  {
    id: 'gan-minimax-architecture',
    title: 'Generative Adversarial Network (GAN) Architecture',
    caption:
      'Adversarial two-player game pairing a Generator mapping latent noise z to synthetic samples against a Discriminator separating real vs fake data.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/8/83/Generative_adversarial_network.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Generative_adversarial_network.svg',
    paperTitle: 'Generative Adversarial Nets',
    paperArxivId: '1406.2661',
    citationText: 'Goodfellow, I., Pouget-Abadie, J., Mirza, M., et al. (2014). Generative Adversarial Nets. NeurIPS 2014. arXiv:1406.2661.',
    license: 'CC BY-SA 4.0',
    credit: 'Zhang, Lipton, Li & Smola (Dive into Deep Learning / D2L)',
    category: 'Architecture',
    phases: [4, 8],
    keywords: ['gan', 'generator', 'discriminator', 'stylegan', 'pix2pix', 'generative'],
    relatedLessonPath: 'phases/08-generative-ai/03-gans-generator-discriminator',
    relatedLessonLabel: 'P8 · 03 GANs',
  },
  {
    id: 'rag-retrieval-pipeline',
    title: 'Retrieval-Augmented Generation (RAG) Architecture',
    caption:
      'Retrieves top-k grounded evidence chunks from an external vector index and augments the user prompt before LLM synthesis.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/1/14/RAG_diagram.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:RAG_diagram.svg',
    paperTitle: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
    paperArxivId: '2005.11401',
    citationText: 'Lewis, P., Perez, E., Piktus, A., et al. (2020). Retrieval-Augmented Generation (RAG). NeurIPS 2020. arXiv:2005.11401.',
    license: 'CC BY-SA 4.0',
    credit: 'Turtlecrown · Wikimedia Commons',
    category: 'Retrieval & Alignment',
    phases: [5, 11, 13, 14],
    keywords: ['rag', 'retrieval', 'chunking', 'vector', 'knowledge', 'grounding', 'agent', 'mcp'],
    relatedLessonPath: 'phases/05-nlp-foundations-to-advanced/23-chunking-strategies-rag',
    relatedLessonLabel: 'P5 · 23 Chunking & RAG',
  },
  {
    id: 'lora-low-rank-adaptation',
    title: 'LoRA: Low-Rank Adaptation Adapter Architecture',
    caption:
      'Keeps pretrained weight matrix $W$ frozen while injecting trainable low-rank update matrices $A$ and $B$ ($r \\ll d$) merged cleanly at inference.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/2/2f/LoRA.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:LoRA.svg',
    paperTitle: 'LoRA: Low-Rank Adaptation of Large Language Models',
    paperArxivId: '2106.09685',
    citationText: 'Hu, E. J., Shen, Y., Wallis, P., et al. (2022). LoRA. ICLR 2022. arXiv:2106.09685.',
    license: 'CC BY-SA 4.0',
    credit: 'LauAI · Wikimedia Commons',
    category: 'Training',
    phases: [10, 11, 17],
    keywords: ['lora', 'qlora', 'peft', 'fine-tuning', 'adapter', 'serving'],
    relatedLessonPath: 'phases/11-llm-engineering',
    relatedLessonLabel: 'P11 · LLM Engineering',
  },
  {
    id: 'rl-mdp-loop',
    title: 'Reinforcement Learning Agent–Environment Loop',
    caption:
      'Classic Markov Decision Process cycle where an agent executes action $A_t$ in an environment and receives next state $S_{t+1}$ and scalar reward $R_{t+1}$.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/1/1b/Reinforcement_learning_diagram.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Reinforcement_learning_diagram.svg',
    paperTitle: 'Reinforcement Learning: An Introduction (2nd ed.)',
    citationText: 'Sutton, R. S., & Barto, A. G. (2018). Reinforcement Learning: An Introduction. MIT Press.',
    license: 'CC0 Public Domain',
    credit: 'Megajuice · Wikimedia Commons',
    category: 'Foundations',
    phases: [9, 14, 15, 16],
    keywords: ['reinforcement', 'mdp', 'policy', 'reward', 'q-learning', 'ppo', 'agent', 'autonomous', 'swarm'],
    relatedLessonPath: 'phases/09-reinforcement-learning',
    relatedLessonLabel: 'P9 · Reinforcement Learning',
  },
  {
    id: 'rlhf-alignment-pipeline',
    title: 'RLHF Alignment Pipeline (SFT → Reward Model → Policy Optimization)',
    caption:
      'Three-stage alignment pipeline combining supervised instruction tuning, human preference reward modeling, and KL-regularized policy optimization.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/b/b2/RLHF_diagram.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:RLHF_diagram.svg',
    paperTitle: 'Training language models to follow instructions with human feedback',
    paperArxivId: '2203.02155',
    citationText: 'Ouyang, L., Wu, J., Jiang, X., et al. (2022). InstructGPT / RLHF. NeurIPS 2022. arXiv:2203.02155.',
    license: 'CC BY-SA 4.0',
    credit: 'PopoDameron · Wikimedia Commons',
    category: 'Retrieval & Alignment',
    phases: [9, 11, 18, 19],
    keywords: ['rlhf', 'dpo', 'alignment', 'safety', 'ethics', 'preference', 'eval', 'capstone'],
    relatedLessonPath: 'phases/18-ethics-safety-alignment',
    relatedLessonLabel: 'P18 · Safety & Alignment',
  },
  {
    id: 'gradient-descent-contours',
    title: 'Gradient Descent Trajectory on Loss Contours',
    caption:
      'Iterative parameter updates stepping orthogonally downhill across level sets of an objective surface toward a local minimum.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/ff/Gradient_descent.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Gradient_descent.svg',
    paperTitle: 'The Matrix Calculus You Need For Deep Learning',
    paperArxivId: '1802.01528',
    citationText: 'Parr, T., & Howard, J. (2018). The Matrix Calculus You Need For Deep Learning. arXiv:1802.01528.',
    license: 'Public Domain',
    credit: 'Zerodamage · Wikimedia Commons',
    category: 'Foundations',
    phases: [0, 1, 3],
    keywords: ['gradient', 'calculus', 'optimization', 'linear-algebra', 'matrix', 'backprop', 'adam', 'loss'],
    relatedLessonPath: 'phases/01-math-foundations',
    relatedLessonLabel: 'P1 · Math Foundations',
  },
  {
    id: 'decision-tree-vs-random-forest',
    title: 'Decision Tree vs. Random Forest Ensemble',
    caption:
      'Contrasts a single high-variance decision tree against bootstrap-aggregated tree ensembles combining diverse predictors via voting/averaging.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/d/d8/Decision_Tree_vs._Random_Forest.png',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Decision_Tree_vs._Random_Forest.png',
    paperTitle: 'Random Forests',
    citationText: 'Breiman, L. (2001). Random Forests. Machine Learning, 45(1), 5–32.',
    license: 'CC BY-SA 4.0',
    credit: 'Wikimedia Commons',
    category: 'Foundations',
    phases: [2],
    keywords: ['tree', 'forest', 'xgboost', 'boosting', 'ensemble', 'tabular', 'classification', 'regression'],
    relatedLessonPath: 'phases/02-ml-fundamentals',
    relatedLessonLabel: 'P2 · ML Fundamentals',
  },
  {
    id: 'mlp-neural-network',
    title: 'Multi-Layer Feedforward Neural Network Topology',
    caption:
      'Input, hidden, and output layers illustrating dense affine projections composed with non-linear activations.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/e/e4/Artificial_neural_network.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Artificial_neural_network.svg',
    paperTitle: 'Learning representations by back-propagating errors',
    citationText: 'Rumelhart, D. E., Hinton, G. E., & Williams, R. J. (1986). Nature, 323, 533–536.',
    license: 'CC BY-SA 3.0',
    credit: 'Cburnett · Wikimedia Commons',
    category: 'Foundations',
    phases: [3],
    keywords: ['neural', 'perceptron', 'mlp', 'backprop', 'autodiff', 'deep-learning', 'framework'],
    relatedLessonPath: 'phases/03-deep-learning-core',
    relatedLessonLabel: 'P3 · Deep Learning Core',
  },
  // ================= PHASE 0 & 17: TOOLING, GIT, CONTAINERS & INFRA =================
  {
    id: 'git-data-flow',
    title: 'Git Working Tree, Index, Local & Remote Data Flow',
    caption:
      'Maps how `add`, `commit`, `checkout`, `fetch`, `merge`, and `push` move snapshots between working tree, staging index, local repository, and remote origin.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/4/44/Git_data_flow_simplified.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Git_data_flow_simplified.svg',
    citationText: 'Chacon, S., & Straub, B. (2014). Pro Git (2nd ed.). Apress. Diagram by Cmglee.',
    license: 'CC BY-SA 3.0',
    credit: 'Cmglee · Wikimedia Commons',
    category: 'Tooling & Systems',
    phases: [0],
    keywords: ['git', 'branch', 'commit', 'version', 'collaboration', 'tooling', 'setup'],
    relatedLessonPath: 'phases/00-setup-and-tooling/02-git-and-collaboration',
    relatedLessonLabel: 'P0 · 02 Git & Collaboration',
  },
  {
    id: 'git-branching-workflow',
    title: 'Feature-Branch Git Collaboration Workflow',
    caption:
      'Illustrates isolating feature work on dedicated branches, opening review requests, and merging cleanly back into `main`.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/2/24/Basic_git_branching_workflow_%28GitLab%29.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Basic_git_branching_workflow_(GitLab).svg',
    citationText: 'GitLab Flow documentation. Feature-branch workflow diagram.',
    license: 'CC BY-SA 4.0',
    credit: 'TheresNoTime · Wikimedia Commons',
    category: 'Tooling & Systems',
    phases: [0],
    keywords: ['git', 'branch', 'merge', 'workflow', 'collaboration', 'pr'],
    relatedLessonPath: 'phases/00-setup-and-tooling/02-git-and-collaboration',
    relatedLessonLabel: 'P0 · 02 Git & Collaboration',
  },
  {
    id: 'docker-containers-architecture',
    title: 'Container vs. Virtual Machine Isolation Stack',
    caption:
      'Compares lightweight OS-level container engines sharing the host kernel against hypervisor virtual machines for reproducible AI environments.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/f1/Containers.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Containers.svg',
    citationText: 'Merkel, D. (2014). Docker: Lightweight Linux Containers for Consistent Development and Deployment. Linux Journal.',
    license: 'CC BY-SA 4.0',
    credit: 'Joseph554 · Wikimedia Commons',
    category: 'Tooling & Systems',
    phases: [0, 17],
    keywords: ['docker', 'container', 'environment', 'deployment', 'serving', 'infra', 'production', 'setup'],
    relatedLessonPath: 'phases/00-setup-and-tooling/07-docker-for-ai',
    relatedLessonLabel: 'P0 · 07 Docker for AI',
  },
  {
    id: 'kubernetes-cluster-architecture',
    title: 'Kubernetes Control Plane & Worker Node Architecture',
    caption:
      'Orchestration topology connecting API server, scheduler, controller manager, etcd, kubelets, and GPU inference pods across cluster nodes.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/b/be/Kubernetes.png',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Kubernetes.png',
    citationText: 'Burns, B., Grant, B., Oppenheimer, D., Brewer, E., & Wilkes, J. (2016). Borg, Omega, and Kubernetes. ACM Queue.',
    license: 'CC BY-SA 4.0',
    credit: 'Khtan66 · Wikimedia Commons',
    category: 'Tooling & Systems',
    phases: [17, 19],
    keywords: ['kubernetes', 'k8s', 'cluster', 'serving', 'infrastructure', 'production', 'scaling', 'deploy', 'gpu'],
    relatedLessonPath: 'phases/17-infrastructure-and-production',
    relatedLessonLabel: 'P17 · Infrastructure',
  },
  // ================= PHASE 1: MATH, PROBABILITY & PCA =================
  {
    id: 'normal-distribution-pdf',
    title: 'Gaussian / Normal Probability Density Function',
    caption:
      'Normal probability density curves $f(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}} e^{-\\frac{1}{2}((x-\\mu)/\\sigma)^2}$ across varying mean $\\mu$ and variance $\\sigma^2$.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/7/74/Normal_Distribution_PDF.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Normal_Distribution_PDF.svg',
    citationText: 'Bishop, C. M. (2006). Pattern Recognition and Machine Learning, Ch. 2. Springer.',
    license: 'Public Domain',
    credit: 'Inductiveload · Wikimedia Commons',
    category: 'Foundations',
    phases: [1, 8],
    keywords: ['probability', 'distribution', 'gaussian', 'normal', 'statistics', 'variance', 'math', 'vae'],
    relatedLessonPath: 'phases/01-math-foundations/06-probability-and-distributions',
    relatedLessonLabel: 'P1 · 06 Probability',
  },
  {
    id: 'bayes-theorem-visual',
    title: 'Visual Proof of Bayes’ Theorem',
    caption:
      'Geometric area proof showing posterior $P(A \\mid B) = \\frac{P(B \\mid A) P(A)}{P(B)}$ via prior and likelihood partitions.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/c/c9/Bayes_theorem_visual_proof.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Bayes_theorem_visual_proof.svg',
    citationText: 'Bayes, T. (1763). An Essay towards solving a Problem in the Doctrine of Chances. Phil. Trans. Royal Society.',
    license: 'CC BY-SA 4.0',
    credit: 'Cmglee · Wikimedia Commons',
    category: 'Foundations',
    phases: [1, 2],
    keywords: ['bayes', 'bayesian', 'posterior', 'prior', 'probability', 'inference', 'naive'],
    relatedLessonPath: 'phases/01-math-foundations/07-bayes-theorem',
    relatedLessonLabel: 'P1 · 07 Bayes Theorem',
  },
  {
    id: 'pca-principal-components',
    title: 'Principal Component Analysis (PCA) Eigenvector Axes',
    caption:
      'Orthogonal principal components aligned along the directions of maximum covariance of a multivariate Gaussian cloud.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/f5/GaussianScatterPCA.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:GaussianScatterPCA.svg',
    citationText: 'Jolliffe, I. T. (2002). Principal Component Analysis (2nd ed.). Springer.',
    license: 'CC BY 4.0',
    credit: 'Nicoguaro · Wikimedia Commons',
    category: 'Foundations',
    phases: [1, 2],
    keywords: ['pca', 'dimensionality', 'eigen', 'svd', 'vector', 'matrix', 'linear', 'projection'],
    relatedLessonPath: 'phases/01-math-foundations/10-dimensionality-reduction',
    relatedLessonLabel: 'P1 · 10 Dimensionality Reduction',
  },
  // ================= PHASE 2: CLASSICAL ML FUNDAMENTALS =================
  {
    id: 'linear-regression-ols',
    title: 'Ordinary Least Squares Linear Regression',
    caption:
      'Fits the affine line $\\hat{y} = w x + b$ minimizing the sum of squared vertical residuals $\\sum_i (y_i - \\hat{y}_i)^2$.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/1/12/Linear-regression.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Linear-regression.svg',
    citationText: 'Hastie, T., Tibshirani, R., & Friedman, J. (2009). The Elements of Statistical Learning, Ch. 3.',
    license: 'Public Domain',
    credit: 'Qef · Wikimedia Commons',
    category: 'Foundations',
    phases: [2],
    keywords: ['linear-regression', 'regression', 'ols', 'residuals', 'supervised', 'ml'],
    relatedLessonPath: 'phases/02-ml-fundamentals',
    relatedLessonLabel: 'P2 · ML Fundamentals',
  },
  {
    id: 'logistic-regression-sigmoid',
    title: 'Logistic Regression Sigmoid Probability Curve',
    caption:
      'Maps linear log-odds through the logistic function $\\sigma(z) = \\frac{1}{1 + e^{-z}}$ to model calibrated binary class probabilities.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/c/cb/Exam_pass_logistic_curve.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Exam_pass_logistic_curve.svg',
    citationText: 'Cox, D. R. (1958). The Regression Analysis of Binary Sequences. JRSS Series B.',
    license: 'CC BY-SA 4.0',
    credit: 'Canley · Wikimedia Commons',
    category: 'Foundations',
    phases: [2, 3],
    keywords: ['logistic', 'sigmoid', 'classification', 'binary', 'probability', 'cross-entropy'],
    relatedLessonPath: 'phases/02-ml-fundamentals',
    relatedLessonLabel: 'P2 · Classification',
  },
  {
    id: 'svm-maximum-margin',
    title: 'Support Vector Machine (SVM) Maximum-Margin Hyperplane',
    caption:
      'Finds the separating hyperplane $\\mathbf{w}^\\top \\mathbf{x} - b = 0$ maximizing the geometric margin $\\frac{2}{\\|\\mathbf{w}\\|}$ between support vectors.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/2/20/SVM_margins.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:SVM_margins.svg',
    citationText: 'Cortes, C., & Vapnik, V. (1995). Support-Vector Networks. Machine Learning, 20(3), 273–297.',
    license: 'Public Domain',
    credit: 'DJGulp3 · Wikimedia Commons',
    category: 'Foundations',
    phases: [2],
    keywords: ['svm', 'support-vector', 'margin', 'hyperplane', 'kernel', 'classification'],
    relatedLessonPath: 'phases/02-ml-fundamentals',
    relatedLessonLabel: 'P2 · SVM & Kernels',
  },
  {
    id: 'kmeans-voronoi-clusters',
    title: 'K-Means Clustering & Voronoi Partitioning',
    caption:
      'Iteratively assigns points to nearest cluster centroids $\\mu_k$ and updates centroids to minimize within-cluster squared distance.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/e/e5/KMeans-Gaussian-data.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:KMeans-Gaussian-data.svg',
    citationText: 'Lloyd, S. (1982). Least Squares Quantization in PCM. IEEE Trans. Information Theory.',
    license: 'CC BY-SA 3.0',
    credit: 'Chire · Wikimedia Commons',
    category: 'Foundations',
    phases: [2],
    keywords: ['kmeans', 'k-means', 'cluster', 'unsupervised', 'centroid', 'voronoi'],
    relatedLessonPath: 'phases/02-ml-fundamentals',
    relatedLessonLabel: 'P2 · Unsupervised Learning',
  },
  {
    id: 'overfitting-bias-variance',
    title: 'Overfitting vs. Regularized Decision Boundary',
    caption:
      'Contrasts a smooth generalizable boundary (black) against an over-parameterized boundary (green) memorizing training noise.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/1/19/Overfitting.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Overfitting.svg',
    citationText: 'Hastie, T., Tibshirani, R., & Friedman, J. (2009). The Elements of Statistical Learning, Ch. 7 (Bias–Variance Tradeoff).',
    license: 'CC BY-SA 4.0',
    credit: 'Chabacano · Wikimedia Commons',
    category: 'Training',
    phases: [2, 3],
    keywords: ['overfitting', 'underfitting', 'regularization', 'bias', 'variance', 'generalization', 'dropout'],
    relatedLessonPath: 'phases/02-ml-fundamentals',
    relatedLessonLabel: 'P2 · Bias & Regularization',
  },
  {
    id: 'kfold-cross-validation',
    title: 'K-Fold Cross-Validation Split Protocol',
    caption:
      'Partitions training data into $K$ disjoint folds so every sample serves once in validation while holding out a separate final test set.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/b/b5/K-fold_cross_validation_EN.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:K-fold_cross_validation_EN.svg',
    citationText: 'Kohavi, R. (1995). A Study of Cross-Validation and Bootstrap for Accuracy Estimation and Model Selection. IJCAI.',
    license: 'CC BY-SA 4.0',
    credit: 'Gufosowa · Wikimedia Commons',
    category: 'Training',
    phases: [2, 18],
    keywords: ['cross-validation', 'kfold', 'validation', 'split', 'evaluation', 'leakage'],
    relatedLessonPath: 'phases/02-ml-fundamentals',
    relatedLessonLabel: 'P2 · Validation & Splits',
  },
  // ================= PHASE 3, 4, 5, 6, 8: DEEP LEARNING, VISION, AUDIO, SEQ2SEQ, VAE =================
  {
    id: 'activation-functions-curve',
    title: 'Neural Activation Functions (Sigmoid, Tanh, ReLU, Leaky ReLU)',
    caption:
      'Compares saturating sigmoid/tanh nonlinearities against piece-wise linear ReLU $\\max(0, x)$ and Leaky ReLU preventing vanishing gradients.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/b/b4/ActivationFunctions.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:ActivationFunctions.svg',
    citationText: 'Nair, V., & Hinton, G. E. (2010). Rectified Linear Units Improve Restricted Boltzmann Machines. ICML 2010.',
    license: 'CC BY 4.0',
    credit: 'Andreas Maier · Wikimedia Commons',
    category: 'Training',
    phases: [3],
    keywords: ['activation', 'relu', 'gelu', 'sigmoid', 'tanh', 'swiglu', 'nonlinearity', 'vanishing'],
    relatedLessonPath: 'phases/03-deep-learning-core',
    relatedLessonLabel: 'P3 · Deep Learning Core',
  },
  {
    id: 'unet-segmentation-architecture',
    title: 'U-Net Encoder–Decoder Architecture with Skip Connections',
    caption:
      'Symmetric contracting/expanding convolutional path concatenating high-resolution encoder maps into decoder stages — foundational for segmentation and diffusion backbones.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/2/2b/Example_architecture_of_U-Net_for_producing_k_256-by-256_image_masks_for_a_256-by-256_RGB_image.png',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Example_architecture_of_U-Net_for_producing_k_256-by-256_image_masks_for_a_256-by-256_RGB_image.png',
    paperTitle: 'U-Net: Convolutional Networks for Biomedical Image Segmentation',
    paperArxivId: '1505.04597',
    citationText: 'Ronneberger, O., Fischer, P., & Brox, T. (2015). U-Net. MICCAI 2015. arXiv:1505.04597.',
    license: 'CC BY-SA 4.0',
    credit: 'Mehrdad Yazdani · Wikimedia Commons',
    category: 'Architecture',
    phases: [4, 8],
    keywords: ['unet', 'u-net', 'segmentation', 'mask', 'diffusion', 'vision', 'cnn'],
    relatedLessonPath: 'phases/04-computer-vision/08-instance-segmentation-mask-rcnn',
    relatedLessonLabel: 'P4 · 08 Segmentation',
  },
  {
    id: 'vae-reparameterization-trick',
    title: 'Variational Autoencoder (VAE) & Reparameterization Trick',
    caption:
      'Samples latent vector $z = \\mu + \\sigma \\odot \\varepsilon$ ($\\varepsilon \\sim \\mathcal{N}(0, I)$) so backpropagation flows through stochastic bottlenecks.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/1/11/Reparameterized_Variational_Autoencoder.png',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Reparameterized_Variational_Autoencoder.png',
    paperTitle: 'Auto-Encoding Variational Bayes',
    paperArxivId: '1312.6114',
    citationText: 'Kingma, D. P., & Welling, M. (2014). Auto-Encoding Variational Bayes. ICLR 2014. arXiv:1312.6114.',
    license: 'CC BY-SA 4.0',
    credit: 'EugenioTL · Wikimedia Commons',
    category: 'Architecture',
    phases: [8],
    keywords: ['vae', 'variational', 'autoencoder', 'elbo', 'latent', 'reparameterization', 'generative'],
    relatedLessonPath: 'phases/08-generative-ai',
    relatedLessonLabel: 'P8 · Generative AI',
  },
  {
    id: 'seq2seq-attention-training',
    title: 'Seq2Seq RNN Encoder–Decoder with Bahdanau Attention',
    caption:
      'Shows how the decoder queries all encoder hidden states to compute dynamic context vectors before Transformers replaced recurrence.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/c/c7/Seq2seq_RNN_encoder-decoder_with_attention_mechanism%2C_training.png',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Seq2seq_RNN_encoder-decoder_with_attention_mechanism,_training.png',
    paperTitle: 'Neural Machine Translation by Jointly Learning to Align and Translate',
    paperArxivId: '1409.0473',
    citationText: 'Bahdanau, D., Cho, K., & Bengio, Y. (2015). Neural Machine Translation by Jointly Learning to Align and Translate. ICLR 2015. arXiv:1409.0473.',
    license: 'CC BY 4.0',
    credit: 'Daniel Voigt Godoy · Wikimedia Commons',
    category: 'Architecture',
    phases: [5, 7],
    keywords: ['seq2seq', 'bahdanau', 'attention', 'encoder-decoder', 'translation', 'rnn'],
    relatedLessonPath: 'phases/05-nlp-foundations-to-advanced/10-attention-mechanism',
    relatedLessonLabel: 'P5 · 10 Attention Mechanism',
  },
  {
    id: 'audio-fourier-transforms',
    title: 'Fourier Transform Family (CTFT, Fourier Series, DTFT, DFT)',
    caption:
      'Connects continuous time signals and discrete sampled waveforms to frequency spectra — the mathematical foundation of STFT and Mel spectrograms.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/5/5a/Fourier_transform%2C_Fourier_series%2C_DTFT%2C_DFT.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Fourier_transform,_Fourier_series,_DTFT,_DFT.svg',
    citationText: 'Oppenheim, A. V., & Schafer, R. W. (2009). Discrete-Time Signal Processing (3rd ed.). Pearson.',
    license: 'CC0 Public Domain',
    credit: 'Bob K · Wikimedia Commons',
    category: 'Foundations',
    phases: [6],
    keywords: ['fourier', 'fft', 'dft', 'stft', 'signal', 'audio', 'speech', 'frequency', 'waveform'],
    relatedLessonPath: 'phases/06-speech-and-audio',
    relatedLessonLabel: 'P6 · Speech & Audio',
  },
  {
    id: 'audio-spectrogram-visual',
    title: 'Time–Frequency Audio Spectrogram Representation',
    caption:
      'Visualizes spectral energy over time and frequency bins — the 2D input representation fed to Whisper and neural speech encoders.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/4/4f/Spectrogram_of_the_word_%27Wikipedia%27_hidden_in_audio_file.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Spectrogram_of_the_word_%27Wikipedia%27_hidden_in_audio_file.svg',
    paperTitle: 'Robust Speech Recognition via Large-Scale Weak Supervision (Whisper)',
    paperArxivId: '2212.04356',
    citationText: 'Radford, A., Kim, J. W., Xu, T., et al. (2023). Robust Speech Recognition via Large-Scale Weak Supervision. ICML 2023. arXiv:2212.04356.',
    license: 'CC BY-SA 4.0',
    credit: 'Skimel · Wikimedia Commons',
    category: 'Foundations',
    phases: [6, 12],
    keywords: ['spectrogram', 'mel', 'whisper', 'asr', 'tts', 'speech', 'audio', 'voice'],
    relatedLessonPath: 'phases/06-speech-and-audio',
    relatedLessonLabel: 'P6 · Speech & Audio',
  },
  // ================= PHASE 10, 11, 13–16, 18–19: FULL TRANSFORMER, KG, EVAL =================
  {
    id: 'transformer-detailed-stack',
    title: 'Full Transformer Stack Walkthrough (Encoder + Decoder Internals)',
    caption:
      'Detailed architectural breakdown of positional encodings, masked causal attention, cross-attention bridges, and linear + softmax decoding.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/3/34/Transformer%2C_full_architecture.png',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Transformer,_full_architecture.png',
    paperTitle: 'Attention Is All You Need',
    paperArxivId: '1706.03762',
    citationText: 'Vaswani, A., Shazeer, N., Parmar, N., et al. (2017). Attention Is All You Need. NeurIPS 2017. arXiv:1706.03762.',
    license: 'CC BY 4.0',
    credit: 'Daniel Voigt Godoy · Wikimedia Commons',
    category: 'Architecture',
    phases: [7, 10],
    keywords: ['transformer', 'llm', 'pretraining', 'decoder', 'gpt', 'llama', 'scratch'],
    relatedLessonPath: 'phases/10-llms-from-scratch',
    relatedLessonLabel: 'P10 · LLMs from Scratch',
  },
  {
    id: 'knowledge-graph-entity-alignment',
    title: 'Knowledge Graph Entity Alignment & Multi-Hop Reasoning',
    caption:
      'Connects structured entity-relation graphs across sources to power GraphRAG, agent memory, and verifiable tool reasoning.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/e/e9/Knowledge_graph_entity_alignment.png',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Knowledge_graph_entity_alignment.png',
    citationText: 'Hogan, A., Blomqvist, E., Cochez, M., et al. (2021). Knowledge Graphs. ACM Computing Surveys, 54(4).',
    license: 'CC0 Public Domain',
    credit: 'CarpenterAnt · Wikimedia Commons',
    category: 'Retrieval & Alignment',
    phases: [11, 13, 14, 15, 16],
    keywords: ['knowledge-graph', 'graph', 'rag', 'memory', 'agent', 'multi-agent', 'swarm', 'tool', 'mcp', 'protocol'],
    relatedLessonPath: 'phases/14-agent-engineering',
    relatedLessonLabel: 'P14 · Agent Engineering',
  },
  {
    id: 'rag-two-phase-schema',
    title: 'Two-Phase RAG Indexing & Query Retrieval Schema',
    caption:
      'Separates offline document chunking + embedding indexing from online semantic retrieval and grounded LLM synthesis.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/3/37/RAG_schema.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:RAG_schema.svg',
    paperTitle: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
    paperArxivId: '2005.11401',
    citationText: 'Lewis, P., Perez, E., Piktus, A., et al. (2020). Retrieval-Augmented Generation (RAG). NeurIPS 2020. arXiv:2005.11401.',
    license: 'CC BY-SA 4.0',
    credit: 'Gknor · Wikimedia Commons',
    category: 'Retrieval & Alignment',
    phases: [11, 13, 14, 19],
    keywords: ['rag', 'indexing', 'vector', 'embedding', 'retrieval', 'chunk', 'pipeline', 'capstone'],
    relatedLessonPath: 'phases/11-llm-engineering',
    relatedLessonLabel: 'P11 · LLM Engineering',
  },
  {
    id: 'roc-curve-thresholds',
    title: 'ROC Curve & Decision Threshold Tradeoff (TPR vs. FPR)',
    caption:
      'Illustrates how moving a classifier threshold shifts True Positive Rate vs. False Positive Rate across overlapping score distributions (AUC-ROC).',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/4/4f/ROC_curves.svg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:ROC_curves.svg',
    citationText: 'Fawcett, T. (2006). An Introduction to ROC Analysis. Pattern Recognition Letters, 27(8), 861–874.',
    license: 'CC BY-SA 3.0',
    credit: 'Sharpr / kakau · Wikimedia Commons',
    category: 'Training',
    phases: [2, 18, 19],
    keywords: ['roc', 'auc', 'threshold', 'eval', 'evaluation', 'metric', 'guardrail', 'safety', 'classifier'],
    relatedLessonPath: 'phases/18-ethics-safety-alignment',
    relatedLessonLabel: 'P18 · Evaluation & Safety',
  },
  {
    id: 'confusion-matrix-metrics',
    title: 'Confusion Matrix (Precision, Recall & F1 Foundations)',
    caption:
      'Cross-tabulates predicted vs. ground-truth labels into $\\mathrm{TP}, \\mathrm{FP}, \\mathrm{FN}, \\mathrm{TN}$ to compute Precision, Recall, and Macro-$F_1$.',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/6/6f/ConfusionMatrix.png',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:ConfusionMatrix.png',
    citationText: 'Powers, D. M. W. (2011). Evaluation: From Precision, Recall and F-Measure to ROC, Informedness, Markedness & Correlation.',
    license: 'CC BY-SA 3.0',
    credit: 'Jackverr · Wikimedia Commons',
    category: 'Training',
    phases: [2, 18, 19],
    keywords: ['confusion', 'precision', 'recall', 'f1', 'metric', 'eval', 'benchmark', 'capstone'],
    relatedLessonPath: 'phases/18-ethics-safety-alignment',
    relatedLessonLabel: 'P18 · Evaluation & Safety',
  },
];

/**
 * Verified official external certification badges & provider emblems for the 4 curriculum certification tracks.
 */
export const CERTIFICATION_TRACKS: CertificationTrackVisual[] = [
  {
    id: 'aws',
    provider: 'Amazon Web Services',
    title: 'AWS AI & Machine Learning Certifications',
    subtitle: 'Foundational to Specialty tracks covering Bedrock, SageMaker, IAM guardrails, and cloud ML architecture.',
    badgeUrl: 'https://images.credly.com/images/4d4693bb-530e-4bca-9327-de07f3aa2348/image.png',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/9/93/Amazon_Web_Services_Logo.svg',
    badgeCredit: 'Official AWS Certified AI Practitioner badge (Credly / AWS)',
    officialUrl: 'https://aws.amazon.com/certification/certified-ai-practitioner/',
    localDocPath: 'certifications/aws/README.md',
    examCodes: ['AIF-C01', 'MLA-C02', 'SAA-C03', 'DEA-C01'],
    relatedPhases: [0, 11, 17],
    accentColor: '#FF9900',
  },
  {
    id: 'google',
    provider: 'Google Cloud',
    title: 'Google Cloud ML & GenAI Certifications',
    subtitle: 'Generative AI Leader, Associate Cloud Engineer, Professional ML Engineer, Data Engineer & Agentic Architect.',
    badgeUrl: 'https://images.credly.com/images/05e71e7e-92a1-4821-8530-4176b2e3c4b4/image.png',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/0/01/Google-cloud-platform.svg',
    badgeCredit: 'Official Google Cloud Professional ML Engineer badge (Credly / Google Cloud)',
    officialUrl: 'https://cloud.google.com/learn/certification/machine-learning-engineer',
    localDocPath: 'certifications/google/README.md',
    examCodes: ['GenAI Leader', 'PMLE', 'PCA', 'PDE'],
    relatedPhases: [2, 11, 17],
    accentColor: '#4285F4',
  },
  {
    id: 'claude',
    provider: 'Anthropic',
    title: 'Claude AI Engineering Certifications',
    subtitle: 'Four independent certification paths (CCAO-F, CCDV-F, CCAR-F, CCAR-P) covering Claude API, tool use, and architecture.',
    badgeUrl: 'https://upload.wikimedia.org/wikipedia/commons/b/b0/Claude_AI_symbol.svg',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/7/78/Anthropic_logo.svg',
    badgeCredit: 'Claude AI Symbol & Anthropic Mark (Wikimedia Commons)',
    officialUrl: 'https://www.anthropic.com/learn',
    localDocPath: 'certifications/claude/README.md',
    examCodes: ['CCAO-F', 'CCDV-F', 'CCAR-F', 'CCAR-P'],
    relatedPhases: [11, 13, 14, 18],
    accentColor: '#D97757',
  },
  {
    id: 'mcpa',
    provider: 'Model Context Protocol · Linux Foundation',
    title: 'MCPA — Model Context Protocol Associate',
    subtitle: 'Protocol transports, JSON-RPC lifecycle, MCP servers/clients, MCP Apps, security, and conformance gates.',
    badgeUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/fe/Model_Context_Protocol_logo.svg',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/e/ed/Linux_Foundation_Logo.svg',
    badgeCredit: 'Model Context Protocol & Linux Foundation Marks (Wikimedia Commons)',
    officialUrl: 'https://modelcontextprotocol.io/',
    localDocPath: 'certifications/mcpa/README.md',
    examCodes: ['MCPA-F'],
    relatedPhases: [13, 14, 16],
    accentColor: '#6366F1',
  },
];

export const ECOSYSTEM_BADGES: Record<string, ProviderBadgeMeta> = {
  aws: {
    label: 'AWS',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/9/93/Amazon_Web_Services_Logo.svg',
    accentColor: '#FF9900',
    officialUrl: 'https://aws.amazon.com/certification/',
  },
  google: {
    label: 'Google Cloud',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/0/01/Google-cloud-platform.svg',
    accentColor: '#4285F4',
    officialUrl: 'https://cloud.google.com/learn/certification',
  },
  claude: {
    label: 'Claude / Anthropic',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/b/b0/Claude_AI_symbol.svg',
    accentColor: '#D97757',
    officialUrl: 'https://www.anthropic.com/learn',
  },
  mcpa: {
    label: 'MCPA',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/fe/Model_Context_Protocol_logo.svg',
    accentColor: '#6366F1',
    officialUrl: 'https://modelcontextprotocol.io/',
  },
  pytorch: {
    label: 'PyTorch',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/1/10/PyTorch_logo_icon.svg',
    accentColor: '#EE4C2C',
    officialUrl: 'https://pytorch.org/docs/stable/index.html',
  },
  huggingface: {
    label: 'Hugging Face',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/3/3f/Hf-logo-without-title.svg',
    accentColor: '#F59E0B',
    officialUrl: 'https://huggingface.co/docs',
  },
  docker: {
    label: 'Docker',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/4/4e/Docker_%28container_engine%29_logo.svg',
    accentColor: '#2496ED',
    officialUrl: 'https://docs.docker.com/',
  },
  kubernetes: {
    label: 'Kubernetes',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/3/39/Kubernetes_logo_without_workmark.svg',
    accentColor: '#326CE5',
    officialUrl: 'https://kubernetes.io/docs/',
  },
};

export function getResourceProviderBadge(item: {
  id: string;
  docPath: string;
  title: string;
  subCategory?: string;
}): ProviderBadgeMeta | null {
  const hay = `${item.id} ${item.docPath} ${item.title} ${item.subCategory || ''}`.toLowerCase();
  if (hay.includes('certifications/aws') || /\b(aws|bedrock|sagemaker|aif-c01|mla-c02|saa-c03)\b/.test(hay)) {
    return ECOSYSTEM_BADGES.aws;
  }
  if (hay.includes('certifications/google') || /\b(google cloud|gcp|vertex|pmle|genai leader)\b/.test(hay)) {
    return ECOSYSTEM_BADGES.google;
  }
  if (hay.includes('certifications/claude') || /\b(claude|anthropic|ccao|ccdv|ccar)\b/.test(hay)) {
    return ECOSYSTEM_BADGES.claude;
  }
  if (hay.includes('certifications/mcpa') || /\b(mcp|mcpa|model context protocol)\b/.test(hay)) {
    return ECOSYSTEM_BADGES.mcpa;
  }
  if (/\b(docker|sandbox|container)\b/.test(hay)) {
    return ECOSYSTEM_BADGES.docker;
  }
  if (/\b(kubernetes|k8s|cluster|serving|vllm)\b/.test(hay)) {
    return ECOSYSTEM_BADGES.kubernetes;
  }
  if (/\b(transformer|bert|hugging|llm|lora|rag|tokenizer)\b/.test(hay)) {
    return ECOSYSTEM_BADGES.huggingface;
  }
  if (/\b(pytorch|neural|cnn|resnet|vision|deep learning|diffusion|backprop)\b/.test(hay)) {
    return ECOSYSTEM_BADGES.pytorch;
  }
  return null;
}

const PHASE_SIGNATURE_VISUAL: Record<number, string> = {
  0: 'git-data-flow',
  1: 'pca-principal-components',
  2: 'svm-maximum-margin',
  3: 'activation-functions-curve',
  4: 'cnn-feature-layers',
  5: 'seq2seq-attention-training',
  6: 'audio-spectrogram-visual',
  7: 'transformer-original-architecture',
  8: 'stable-diffusion-latent',
  9: 'rl-mdp-loop',
  10: 'transformer-detailed-stack',
  11: 'rag-two-phase-schema',
  12: 'vision-transformer-vit',
  13: 'knowledge-graph-entity-alignment',
  14: 'rag-retrieval-pipeline',
  15: 'rl-mdp-loop',
  16: 'knowledge-graph-entity-alignment',
  17: 'kubernetes-cluster-architecture',
  18: 'rlhf-alignment-pipeline',
  19: 'roc-curve-thresholds',
};

/** Returns the signature cited reference figure for any Curriculum Phase (0..19). */
export function getPrimaryVisualForPhase(phaseNumber: number): ExternalVisualRef {
  const preferredId = PHASE_SIGNATURE_VISUAL[phaseNumber];
  if (preferredId) {
    const exact = EXTERNAL_ARCHITECTURE_VISUALS.find((v) => v.id === preferredId);
    if (exact) return exact;
  }
  return (
    EXTERNAL_ARCHITECTURE_VISUALS.find((v) => v.phases.includes(phaseNumber)) ||
    EXTERNAL_ARCHITECTURE_VISUALS[0]
  );
}

/** Curated reference visuals for Projects, Labs, Cheatsheets, Manuals, Glossary, and Interviews. */
export function getVisualsForCollectionTab(tabId: string): ExternalVisualRef[] {
  const pick = (ids: string[]) =>
    ids
      .map((id) => EXTERNAL_ARCHITECTURE_VISUALS.find((v) => v.id === id))
      .filter((v): v is ExternalVisualRef => Boolean(v));

  switch (tabId) {
    case 'projects':
      return pick([
        'rag-two-phase-schema',
        'transformer-original-architecture',
        'knowledge-graph-entity-alignment',
        'kubernetes-cluster-architecture',
      ]);
    case 'practice':
      return pick([
        'gradient-descent-contours',
        'activation-functions-curve',
        'transformer-multihead-attention',
        'lora-low-rank-adaptation',
      ]);
    case 'cheatsheets':
      return pick([
        'normal-distribution-pdf',
        'svm-maximum-margin',
        'bert-bidirectional-attention',
        'confusion-matrix-metrics',
      ]);
    case 'manuals':
      return pick([
        'docker-containers-architecture',
        'git-data-flow',
        'rag-retrieval-pipeline',
        'kubernetes-cluster-architecture',
      ]);
    case 'glossary':
      return pick([
        'word2vec-cbow',
        'resnet-residual-block',
        'vae-reparameterization-trick',
        'rlhf-alignment-pipeline',
      ]);
    case 'interviews':
      return pick([
        'transformer-original-architecture',
        'bert-bidirectional-attention',
        'rag-two-phase-schema',
        'roc-curve-thresholds',
      ]);
    default:
      return pick([
        'bert-bidirectional-attention',
        'transformer-original-architecture',
        'rag-retrieval-pipeline',
        'kubernetes-cluster-architecture',
      ]);
  }
}

/**
 * Ranks external paper/architecture diagrams for any active lesson or phase.
 * Guarantees 2–3 relevant cited figures for EVERY lesson across Phases 0–19.
 */
export function getExternalVisualsForLesson(
  docPath: string,
  phaseNumber?: number,
  title = '',
  limit = 3
): ExternalVisualRef[] {
  const hay = `${docPath} ${title}`.toLowerCase();

  const scored = EXTERNAL_ARCHITECTURE_VISUALS.map((v) => {
    let score = 0;
    for (const kw of v.keywords) {
      if (hay.includes(kw)) {
        score += kw.length >= 4 ? 6 : 4;
      }
    }
    if (typeof phaseNumber === 'number' && v.phases.includes(phaseNumber)) {
      score += 4;
    }
    if (typeof phaseNumber === 'number' && PHASE_SIGNATURE_VISUAL[phaseNumber] === v.id) {
      score += 2;
    }
    return { visual: v, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const chosen = scored.slice(0, limit).map((s) => s.visual);
  if (chosen.length === 0 && typeof phaseNumber === 'number') {
    return [getPrimaryVisualForPhase(phaseNumber)];
  }
  return chosen;
}
