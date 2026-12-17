import { configure } from '@testing-library/react-native';

// Com cobertura e cache frio o primeiro render passa de 1 s.
configure({ asyncUtilTimeout: 5000 });
