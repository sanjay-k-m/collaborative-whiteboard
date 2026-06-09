import { KeycloakProvider } from './KeycloakContext';
import WhiteboardCanvas from './components/WhiteboardCanvas';
import './styles/main.scss';

function App() {
  return (
    <KeycloakProvider>
      <WhiteboardCanvas />
    </KeycloakProvider>
  );
}

export default App;
