# Soberana - compilacao em Linux/macOS (g++ ou clang++, C++17).
#   make                  # otimizado para o processador desta maquina
#   make ARCH=x86-64-v3   # AVX2 (computadores de ~2013 em diante)
#   make ARCH=x86-64-v2   # compativel (SSE4.2/POPCNT)
CXX  ?= g++
PY   ?= python3
ARCH ?= native
EXE  ?= soberana
SRCS = main.cpp position.cpp evaluate.cpp tt.cpp search.cpp tablebase.cpp
CXXFLAGS ?= -std=c++17 -O3 -DNDEBUG -Wall -Wextra -march=$(ARCH) -pthread

$(EXE): $(SRCS) *.h rede
	$(CXX) $(CXXFLAGS) $(SRCS) -o $(EXE)

bench: $(EXE)
	echo bench | ./$(EXE)

# Gera embedded_net.h com a rede da Soberana 3 (nets/soberana-3.snn5).
rede:
	$(PY) ../scripts/embed_net.py ../nets/soberana-3.snn5

clean:
	rm -f $(EXE)

.PHONY: bench clean rede
