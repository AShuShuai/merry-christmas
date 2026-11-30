import { MemoryPhoto } from '../types';

export const DEFAULT_PHOTOS: MemoryPhoto[] = [
  {
    id: 'erica-1',
    url: '/photos/erica-01.jpg',
    title: 'Niente smancerie, ti voglio bene, buon Natale stronza',
    author: 'Erica',
    angle: 0.25,
    y: 1.2,
    radius: 6.4,
  },
  {
    id: 'erica-2',
    url: '/photos/erica-02.jpg',
    title: 'So che ti manco già',
    author: 'Erica',
    angle: (Math.PI * 2) / 7 + 0.25,
    y: -1.6,
    radius: 7.0,
  },
  {
    id: 'erica-3',
    url: '/photos/erica-03.jpg',
    title: '',
    angle: ((Math.PI * 2) * 2) / 7 + 0.25,
    y: 2.1,
    radius: 6.2,
  },
  {
    id: 'alex-pack-1',
    url: '/photos/alex-01.jpg',
    title: 'Il nostro ritornooo 🫶🏻',
    author: '舒嘉栋',
    slides: [
      {
        url: '/photos/alex-01.jpg',
        title: 'Il nostro ritornooo 🫶🏻',
      },
      {
        url: '/photos/alex-02.jpg',
        title: 'La prossima volta ti andrà meglio ~',
      },
      {
        url: '/photos/alex-03.jpg',
        title: 'Ci dobbiamo ritornareeee',
      },
      {
        url: '/photos/alex-04.jpg',
        title: 'Ci dobbiamo ritornareeee',
      },
      {
        url: '/photos/alex-05.jpg',
        title: 'Ci dobbiamo ritornareeee',
      },
      {
        url: '/photos/alex-06.jpg',
        title: 'Ci dobbiamo ritornareeee',
      },
    ],
    angle: ((Math.PI * 2) * 3) / 7 + 0.25,
    y: -0.5,
    radius: 6.6,
  },
  {
    id: 'baobao-1',
    url: '/photos/baobao-01.jpg',
    title: 'Ti ricorda NY oppure la tua foto profilo di WeChat (che devi ancora riscaricare)? hahaha',
    author: '你的宝宝',
    angle: ((Math.PI * 2) * 4) / 7 + 0.25,
    y: 1.0,
    radius: 6.8,
  },
  {
    id: 'alex-2',
    url: '/photos/alex-07.jpg',
    title: '🤧',
    author: 'Alex',
    angle: ((Math.PI * 2) * 5) / 7 + 0.25,
    y: -1.3,
    radius: 6.5,
  },
  {
    id: 'baobao-2',
    url: '/photos/baobao-02.jpg',
    title: 'Prima videochiamata ~',
    author: '你的宝宝',
    angle: ((Math.PI * 2) * 6) / 7 + 0.25,
    y: 1.6,
    radius: 6.9,
  },
];
